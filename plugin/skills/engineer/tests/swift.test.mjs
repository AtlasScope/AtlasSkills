// Swift repositories: what the instruments can say without compiling. Needs Git, not a Swift toolchain.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { swiftCode, swiftScan, swiftEdges, swiftModule } from "../scripts/swift.mjs";
import { buildGraph, query, report, toText, relations } from "../scripts/structure.mjs";
import { survey, isTest, sourceAndTest, shape } from "../scripts/survey.mjs";
import { isTestPath, notACheck, classify, ranNothing } from "../scripts/redgreen.mjs";

const git = (dir, ...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", ...args], { cwd: dir, encoding: "utf8" });
const write = (dir, files) => { for (const [f, text] of Object.entries(files)) { fs.mkdirSync(path.join(dir, path.dirname(f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); } };

const FILES = {
  "Package.swift": '// swift-tools-version: 6.0\nimport PackageDescription\nlet package = Package(name: "Shop", targets: [.target(name: "Core"), .target(name: "Store", dependencies: ["Core"]), .testTarget(name: "StoreTests", dependencies: ["Store"])])\n',
  "Sources/Core/Money.swift": 'import Foundation\n\npublic struct Money: Sendable {\n    public var cents: Int\n}\n\nstruct Rounding {\n    static let mode = "half-even"\n}\n\nprivate struct Hidden {}\n\npublic func parseMoney(_ text: String) -> Money? {\n    nil\n}\n',
  "Sources/Core/Money+Format.swift": "extension Money {\n    public func formattedForReceipt() -> String {\n        \"\\(cents)\"\n    }\n    private func secretlyRound() -> Int { 0 }\n}\n",
  "Sources/Core/Notes.swift": '// Money and Rounding are only mentioned here, in a comment\nlet note = "Money in a string, and \\(Hidden.self) too"\n/* Rounding /* nested */ Money */\n',
  "Sources/Store/Cart.swift": "import Core\n\npublic final class Cart {\n    var total = Money(cents: 0)\n    func label(for price: Money) -> String {\n        price.formattedForReceipt()\n    }\n    let parseMoney = 1\n}\n",
  "Sources/Store/Peek.swift": "import Core\n\nlet mode = Rounding.mode\n",
  "Tests/StoreTests/CartTests.swift": "import Testing\n@testable import Store\n\n@Test func emptyCart() {\n    #expect(Cart().total.cents == 0)\n}\n",
  "App/ShopApp.swift": "import SwiftUI\nimport Store\n\n@main struct ShopApp: App {\n    var body: some Scene { WindowGroup { CartView(cart: Cart()) } }\n}\n",
  "App/CartView.swift": "import SwiftUI\nimport Store\n\nstruct CartView: View {\n    let cart: Cart\n    var body: some View { Text(\"cart\") }\n}\n",
};

function fixture() {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "engineer-swift-")));
  write(dir, FILES);
  git(dir, "init", "-q", "-b", "main");
  git(dir, "add", ".");
  git(dir, "commit", "-qm", "fixture");
  return dir;
}

test("comments and string contents are not code, line for line", () => {
  const src = FILES["Sources/Core/Notes.swift"], code = swiftCode(src);
  assert.equal(code.split("\n").length, src.split("\n").length);
  assert.ok(!/Money|Rounding|Hidden/.test(code));
  assert.match(code, /let note =/);
  assert.ok(!/inside/.test(swiftCode('let a = #"raw "inside" it"#\nlet b = """\n  inside\n  """\nlet c = 1')));
  assert.match(swiftCode('let a = "x" // inside\nlet c = 1'), /let c = 1/);
});

test("top-level declarations with their access, imports, and members of extensions", () => {
  const s = swiftScan(FILES["Sources/Core/Money.swift"]);
  assert.deepEqual(s.decls.map((d) => [d.kind, d.name, d.access, d.line]), [["struct", "Money", "public", 3], ["struct", "Rounding", "internal", 7], ["func", "parseMoney", "public", 13]]);
  assert.deepEqual(s.imports.map((i) => i.module), ["Foundation"]);
  const t = swiftScan(FILES["Tests/StoreTests/CartTests.swift"]);
  assert.deepEqual(t.imports.map((i) => [i.module, i.testable]), [["Testing", false], ["Store", true]]);
  assert.deepEqual(swiftScan(FILES["Sources/Core/Money+Format.swift"]).members.map((m) => m.name), ["formattedForReceipt"]);
  assert.equal(swiftModule("Packages/Kit/Sources/Core/Models/Money.swift"), "Core");
  assert.equal(swiftModule("App/ShopApp.swift"), null);
});

test("a file uses another only where the language lets it see the declaration", () => {
  const scans = new Map(Object.entries(FILES).filter(([f]) => f.endsWith(".swift")).map(([f, src]) => [f, swiftScan(src)]));
  const edges = swiftEdges(scans), has = (from, to) => edges.find((e) => e.from === from && e.to === to);
  assert.match(has("Sources/Core/Money.swift", "Sources/Store/Cart.swift").basis, /names Money; import Core/);
  // an internal declaration does not cross a plain import; it does cross @testable import
  assert.equal(has("Sources/Core/Money.swift", "Sources/Store/Peek.swift"), undefined);
  assert.match(has("Sources/Store/Cart.swift", "Tests/StoreTests/CartTests.swift").basis, /@testable import Store/);
  // an extension uses the type it extends, and a member only it declares links its callers
  assert.match(has("Sources/Core/Money.swift", "Sources/Core/Money+Format.swift").basis, /same module Core/);
  assert.match(has("Sources/Core/Money+Format.swift", "Sources/Store/Cart.swift").basis, /\.formattedForReceipt; a member only that file declares/);
  // comments and strings link nothing; a property named like a function is not a call
  assert.equal(edges.some((e) => e.to === "Sources/Core/Notes.swift"), false);
  assert.ok(!has("Sources/Core/Money.swift", "Sources/Store/Cart.swift").names.some((n) => n.imported === "parseMoney"));
  // outside a package layout the module is unknown, and the link says so
  assert.match(has("App/CartView.swift", "App/ShopApp.swift").basis, /module is not known/);
  assert.match(has("Sources/Store/Cart.swift", "App/CartView.swift").basis, /import Store/);
});

test("structure: a Swift file has consumers, reach, and a symbol query", () => {
  const dir = fixture();
  try {
    const g = buildGraph(dir);
    const r = report(g, query(g, ["Sources/Core/Money.swift"]));
    assert.deepEqual(r.consumers.filter((e) => e.kind === "uses").map((e) => e.to).sort(), ["Sources/Core/Money+Format.swift", "Sources/Store/Cart.swift"]);
    assert.ok(r.reach.downstream.some((x) => x.path === "Tests/StoreTests/CartTests.swift" && x.depth === 2));
    const text = toText(r);
    assert.match(text, /uses\s+Sources\/Store\/Cart\.swift uses Sources\/Core\/Money\.swift/);
    assert.match(text, /not worked out for Swift/);
    assert.match(r.coverage, /9 Swift files read .* not compiled/);
    const s = report(g, query(g, ["Sources/Store/Cart.swift"], { symbol: "Cart" }));
    assert.deepEqual(s.defined, ["Sources/Store/Cart.swift:3"]);
    assert.deepEqual(s.consumers.map((e) => e.to).sort(), ["App/CartView.swift", "App/ShopApp.swift", "Tests/StoreTests/CartTests.swift"]);
    assert.throws(() => query(g, ["Sources/Core/Money.swift"], { symbol: "Hidden" }), /does not declare Hidden/);
    // co-change between a source file and the test that uses it has a structural reason
    assert.equal(relations(g, ["Sources/Store/Cart.swift"]).get("Tests/StoreTests/CartTests.swift").kind, "uses");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("survey: Swift tests are tests, a used file is not called untested, and lined-up arguments are not nesting", () => {
  for (const p of ["Tests/StoreTests/CartTests.swift", "ShopTests/Thing.swift", "ShopUITests/Flow.swift", "Sources/Store/CartTests.swift"]) assert.equal(isTest(p), true, p);
  for (const p of ["Sources/Store/Cart.swift", "Sources/Store/Contests.swift", "App/Attests/x.swift", "src/latests.js"]) assert.equal(isTest(p), false, p);
  assert.equal(sourceAndTest("Sources/Store/Cart.swift", "ShopTests/CartTests.swift"), true);
  // a call wrapped under its opening bracket is one level deeper, not six
  assert.equal(shape("func f() {\n    let x = call(first: 1,\n                 second: 2,\n                 third: 3)\n    if x {\n        g()\n    }\n}\n").maxDepth, 2);
  const dir = fixture();
  try {
    for (const n of [1, 2, 3]) {
      write(dir, { "Sources/Store/Cart.swift": FILES["Sources/Store/Cart.swift"] + `// change ${n}\n`, "Sources/Core/Money+Format.swift": FILES["Sources/Core/Money+Format.swift"] + `// change ${n}\n`, "Package.swift": FILES["Package.swift"] + `// change ${n}\n` });
      git(dir, "add", "-A");
      git(dir, "commit", "-qm", `change ${n}`);
    }
    const r = survey(dir, {});
    const hot = Object.fromEntries(r.hotspots.map((h) => [h.path, h]));
    assert.equal(hot["Sources/Store/Cart.swift"].tested, true);
    assert.equal(hot["Sources/Store/Cart.swift"].fanIn, 3);
    assert.equal(hot["Package.swift"].tested, true);
    assert.equal(hot["Sources/Core/Money+Format.swift"].tested, false); // nothing under Tests reaches it
    assert.equal(r.cycles.length, 0);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("redgreen: Swift test files, coloured compiler errors, and a run that ran nothing", () => {
  for (const p of ["Tests/StoreTests/CartTests.swift", "ShopTests/Support.swift", "ShopUITests/Flow.swift", "Sources/Store/CartTests.swift"]) assert.equal(isTestPath(p), true, p);
  for (const p of ["Sources/Store/Cart.swift", "Sources/Contests/a.swift", "Sources/Store/Latest.swift"]) assert.equal(isTestPath(p), false, p);
  // the compiler colours diagnostics even into a pipe
  const coloured = "/x/Tests/StoreTests/CartTests.swift:5:13: \x1b[1;31merror: \x1b[1;39mcannot find 'total' in scope\x1b[0;0m\nerror: Build failed";
  assert.match(notACheck({ exit: 1, stdout: coloured }).reason, /Swift code did not compile/);
  assert.ok(notACheck({ exit: 65, stdout: "** TEST BUILD FAILED **" }));
  for (const out of ["CartTests.swift:8: error: -[StoreTests.CartTests testTotal] : XCTAssertEqual failed: (\"2\") is not equal to (\"3\")", "✘ Test emptyCart() recorded an issue at CartTests.swift:5:5: Expectation failed: 1 + 1 == 3"]) assert.equal(notACheck({ exit: 1, stdout: out }), null, out);
  const pass = { exit: 0, stdout: "ok" }, fail = { exit: 1, stdout: "XCTAssertEqual failed" }, none = { exit: 0, stdout: "Build complete!\nwarning: No matching test cases were run" };
  assert.equal(ranNothing(none), true);
  assert.equal(classify(fail, none).outcome, "no-test-ran");
  assert.equal(classify(none, pass).outcome, "no-test-ran");
  assert.equal(classify(fail, pass).outcome, "proved");
});
