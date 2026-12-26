// Xcode projects: target membership from project.pbxproj, build and test results, and the Swift structure
// measures. Small invented fixtures; needs Git and Node only, never Xcode.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { parsePlist, readProject, readScheme, xcodeProjects, xcodeModules, readLog, resultText } from "../scripts/xcode.mjs";
import { swiftFunctions, swiftScan, swiftEdges } from "../scripts/swift.mjs";
import { buildGraph, query, report } from "../scripts/structure.mjs";
import { survey, toText } from "../scripts/survey.mjs";
import { ranNothing, notACheck, classify } from "../scripts/redgreen.mjs";
import { defaultTimeout, checkXcodeCopy } from "../scripts/case.mjs";

const git = (dir, ...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", ...args], { cwd: dir, encoding: "utf8" });
const write = (dir, files) => { for (const [f, text] of Object.entries(files)) { fs.mkdirSync(path.join(dir, path.dirname(f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); } };

// A classic project: an app target whose files sit in groups, a unit-test target hosted by the app, a package product.
const CLASSIC = `// !$*UTF8*$!
{
	archiveVersion = 1;
	objectVersion = 77;
	objects = {
		B1 /* GardenApp.swift in Sources */ = {isa = PBXBuildFile; fileRef = F1 /* GardenApp.swift */; };
		B2 /* PlotView.swift in Sources */ = {isa = PBXBuildFile; fileRef = F2 /* PlotView.swift */; };
		B3 /* PlotTests.swift in Sources */ = {isa = PBXBuildFile; fileRef = F3 /* PlotTests.swift */; };
		F1 /* GardenApp.swift */ = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = GardenApp.swift; sourceTree = "<group>"; };
		F2 /* PlotView.swift */ = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = PlotView.swift; sourceTree = "<group>"; };
		F3 /* PlotTests.swift */ = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = PlotTests.swift; sourceTree = "<group>"; };
		F9 /* Garden.app */ = {isa = PBXFileReference; path = Garden.app; sourceTree = BUILT_PRODUCTS_DIR; };
		G0 = {isa = PBXGroup; children = (G1, G2); sourceTree = "<group>"; };
		G1 /* Garden */ = {isa = PBXGroup; children = (G3); path = Garden; sourceTree = "<group>"; };
		G3 /* Screens */ = {isa = PBXGroup; children = (F1, F2); path = "Screens"; sourceTree = "<group>"; };
		G2 /* GardenTests */ = {isa = PBXGroup; children = (F3); name = GardenTests; path = GardenTests; sourceTree = "<group>"; };
		S1 /* Sources */ = {isa = PBXSourcesBuildPhase; files = (B1, B2); };
		S2 /* Sources */ = {isa = PBXSourcesBuildPhase; files = (B3); };
		P1 /* Soil */ = {isa = XCSwiftPackageProductDependency; productName = Soil; };
		T1 /* Garden */ = {isa = PBXNativeTarget; buildConfigurationList = L1; buildPhases = (S1); dependencies = (); name = Garden; packageProductDependencies = (P1); productType = "com.apple.product-type.application"; };
		T2 /* GardenTests */ = {isa = PBXNativeTarget; buildConfigurationList = L2; buildPhases = (S2); dependencies = (D1); name = GardenTests; productType = "com.apple.product-type.bundle.unit-test"; };
		D1 = {isa = PBXTargetDependency; target = T1 /* Garden */; };
		L1 = {isa = XCConfigurationList; buildConfigurations = (C1); };
		L2 = {isa = XCConfigurationList; buildConfigurations = (C2); };
		C1 /* Debug */ = {isa = XCBuildConfiguration; buildSettings = {PRODUCT_NAME = "$(TARGET_NAME)"; }; name = Debug; };
		C2 /* Debug */ = {isa = XCBuildConfiguration; buildSettings = {PRODUCT_NAME = "$(TARGET_NAME)"; TEST_HOST = "$(BUILT_PRODUCTS_DIR)/Garden.app/$(BUNDLE_EXECUTABLE_FOLDER_PATH)/Garden"; }; name = Debug; };
		R0 /* Project object */ = {isa = PBXProject; mainGroup = G0; targets = (T1, T2); };
	};
	rootObject = R0 /* Project object */;
}
`;

// Xcode 16 and later: targets own folders, with per-target membership exceptions.
const SYNCED = `{
	objects = {
		A1 /* Pantry */ = {isa = PBXFileSystemSynchronizedRootGroup; exceptions = (E1, E2); path = Pantry; sourceTree = "<group>"; };
		E1 = {isa = PBXFileSystemSynchronizedBuildFileExceptionSet; membershipExceptions = (Info.plist, Preview/Sample.swift); target = T1; };
		E2 = {isa = PBXFileSystemSynchronizedBuildFileExceptionSet; membershipExceptions = (Shared/Units.swift); target = T2; };
		G0 = {isa = PBXGroup; children = (A1); sourceTree = "<group>"; };
		T1 = {isa = PBXNativeTarget; buildConfigurationList = L1; fileSystemSynchronizedGroups = (A1); name = "Pantry App"; productType = "com.apple.product-type.application"; };
		T2 = {isa = PBXNativeTarget; buildConfigurationList = L2; name = PantryWidget; productType = "com.apple.product-type.app-extension"; };
		L1 = {isa = XCConfigurationList; buildConfigurations = (C1); };
		L2 = {isa = XCConfigurationList; buildConfigurations = (C2); };
		C1 = {isa = XCBuildConfiguration; buildSettings = {PRODUCT_NAME = "$(TARGET_NAME)"; }; name = Debug; };
		C2 = {isa = XCBuildConfiguration; buildSettings = {PRODUCT_MODULE_NAME = WidgetKitPart; }; name = Debug; };
		R0 = {isa = PBXProject; mainGroup = G0; projectDirPath = ""; targets = (T1, T2); };
	};
	rootObject = R0;
}
`;

const SCHEME = `<?xml version="1.0" encoding="UTF-8"?>
<Scheme version = "1.7">
   <BuildAction parallelizeBuildables = "YES">
      <BuildActionEntries>
         <BuildActionEntry buildForTesting = "YES"><BuildableReference BlueprintName = "Garden" BuildableName = "Garden.app"></BuildableReference></BuildActionEntry>
      </BuildActionEntries>
   </BuildAction>
   <TestAction buildConfiguration = "Debug">
      <TestPlans><TestPlanReference reference = "container:Garden.xctestplan" default = "YES"></TestPlanReference></TestPlans>
      <Testables><TestableReference skipped = "NO"><BuildableReference BlueprintName = "GardenTests"></BuildableReference></TestableReference></Testables>
   </TestAction>
   <LaunchAction><BuildableProductRunnable><BuildableReference BlueprintName = "Garden"></BuildableReference></BuildableProductRunnable></LaunchAction>
</Scheme>
`;

test("an old-style property list: dictionaries, arrays, quoted and bare strings, comments", () => {
  const p = parsePlist('// !$*UTF8*$!\n{ a = 1; /* note */ b = ( x, "y z", ); c = { d = "q\\"uote"; }; e = "$(TARGET_NAME)"; f = Pantry/App.swift; }');
  assert.deepEqual(p, { a: "1", b: ["x", "y z"], c: { d: 'q"uote' }, e: "$(TARGET_NAME)", f: "Pantry/App.swift" });
  assert.throws(() => parsePlist("{ a = ; }"), /project\.pbxproj/);
});

test("targets: files through groups, module names, dependencies, test host, schemes", () => {
  const { targets } = readProject("Garden.xcodeproj/project.pbxproj", CLASSIC);
  const [app, tests] = targets;
  assert.equal(app.name, "Garden");
  assert.equal(app.type, "application");
  assert.deepEqual(app.files, ["Garden/Screens/GardenApp.swift", "Garden/Screens/PlotView.swift"]);
  assert.deepEqual(app.packageProducts, ["Soil"]);
  assert.deepEqual(tests.files, ["GardenTests/PlotTests.swift"]);
  assert.deepEqual(tests.dependsOn, ["Garden"]);
  assert.equal(tests.testHost, "Garden");
  // a project in a subfolder resolves paths from that folder
  assert.deepEqual(readProject("ios/Garden.xcodeproj/project.pbxproj", CLASSIC).targets[0].files, ["ios/Garden/Screens/GardenApp.swift", "ios/Garden/Screens/PlotView.swift"]);
  assert.deepEqual(readScheme("Garden", SCHEME), { name: "Garden", builds: ["Garden"], tests: ["GardenTests"], testPlans: ["Garden.xctestplan"] });
});

test("synchronized folders: every file under the folder, minus its exceptions; an exception for another target adds the file there", () => {
  const files = ["Pantry/App.swift", "Pantry/Info.plist", "Pantry/Preview/Sample.swift", "Pantry/Shared/Units.swift", "Other/Loose.swift"];
  const [app, widget] = readProject("Pantry.xcodeproj/project.pbxproj", SYNCED, files).targets;
  assert.equal(app.module, "Pantry_App"); // spaces become underscores in a module name
  assert.deepEqual(app.folders, ["Pantry"]);
  assert.deepEqual(app.files, ["Pantry/App.swift", "Pantry/Shared/Units.swift"]);
  assert.equal(widget.module, "WidgetKitPart");
  assert.deepEqual(widget.files, ["Pantry/Shared/Units.swift"]);
  const modules = xcodeModules([{ targets: [app, widget] }]);
  assert.deepEqual(modules.get("Pantry/Shared/Units.swift"), ["Pantry_App", "WidgetKitPart"]);
});

test("Swift links use Xcode target membership: the app module and @testable import of it", () => {
  const files = {
    "Garden/Screens/GardenApp.swift": "import SwiftUI\n\n@main struct GardenApp: App {\n    var body: some Scene { WindowGroup { PlotView() } }\n}\n",
    "Garden/Screens/PlotView.swift": "import SwiftUI\n\nstruct PlotView: View {\n    var body: some View { Text(\"plot\") }\n}\n",
    "GardenTests/PlotTests.swift": "import Testing\n@testable import Garden\n\n@Test func plotExists() { _ = PlotView() }\n",
    "Loose/PlotView.swift": "struct PlotView {}\n",
  };
  const scans = new Map(Object.entries(files).map(([f, src]) => [f, swiftScan(src)]));
  const modules = xcodeModules([readProject("Garden.xcodeproj/project.pbxproj", CLASSIC)]);
  const edges = swiftEdges(scans, { modules }), has = (from, to) => edges.filter((e) => e.from === from && e.to === to);
  assert.match(has("Garden/Screens/PlotView.swift", "Garden/Screens/GardenApp.swift")[0].basis, /same module Garden/);
  assert.match(has("Garden/Screens/PlotView.swift", "GardenTests/PlotTests.swift")[0].basis, /@testable import Garden/);
  // the loose file is in no target: the tests cannot see it, and the app does not pick it by name
  assert.equal(has("Loose/PlotView.swift", "GardenTests/PlotTests.swift").length, 0);
  assert.equal(has("Loose/PlotView.swift", "Garden/Screens/GardenApp.swift").length, 0);
});

test("a project Git ignores is read from disk, and structure says so", () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "engineer-xcode-")));
  try {
    write(dir, {
      ".gitignore": "*.xcodeproj\n",
      "project.yml": "name: Garden\n",
      "Garden/Screens/GardenApp.swift": "import SwiftUI\n\n@main struct GardenApp: App {\n    var body: some Scene { WindowGroup { PlotView() } }\n}\n",
      "Garden/Screens/PlotView.swift": "import SwiftUI\n\nstruct PlotView: View {\n    var body: some View { Text(\"plot\") }\n}\n",
      "GardenTests/PlotTests.swift": "import Testing\n@testable import Garden\n\n@Test func plotExists() { _ = PlotView() }\n",
    });
    git(dir, "init", "-q", "-b", "main");
    git(dir, "add", ".");
    git(dir, "commit", "-qm", "fixture");
    write(dir, { "Garden.xcodeproj/project.pbxproj": CLASSIC, "Garden.xcodeproj/xcshareddata/xcschemes/Garden.xcscheme": SCHEME });
    const [p] = xcodeProjects(dir, git(dir, "ls-files").trim().split("\n"));
    assert.equal(p.tracked, false);
    assert.deepEqual(p.schemes.map((s) => s.name), ["Garden"]);
    const g = buildGraph(dir);
    const r = report(g, query(g, ["Garden/Screens/PlotView.swift"]));
    assert.deepEqual(r.consumers.map((e) => [e.to, /same module Garden|@testable import Garden/.test(e.basis)]).sort(), [["Garden/Screens/GardenApp.swift", true], ["GardenTests/PlotTests.swift", true]]);
    assert.match(r.coverage, /Garden\.xcodeproj\/project\.pbxproj \(untracked, read from disk\)/);
    // the copies the run instruments make would lack it
    assert.throws(() => checkXcodeCopy(dir, "xcodebuild test -scheme Garden", {}), /Garden\.xcodeproj is not tracked.*--copy Garden\.xcodeproj/);
    assert.doesNotThrow(() => checkXcodeCopy(dir, "xcodebuild test -scheme Garden", { copy: ["Garden.xcodeproj"] }));
    assert.doesNotThrow(() => checkXcodeCopy(dir, "swift test", {}));
    assert.throws(() => checkXcodeCopy(dir, "xcodebuild test -project Garden.xcodeproj -scheme Garden", {}), /--copy Garden\.xcodeproj/);
    // a command that runs in another folder, such as a package's, opens a different project
    assert.doesNotThrow(() => checkXcodeCopy(dir, "cd Kit && xcodebuild test -scheme Kit-Package", {}));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

const BUILD_FAIL = [
  "/usr/bin/xcodebuild build -scheme Garden -disableAutomaticPackageResolution CODE_SIGNING_ALLOWED=NO",
  "CompileSwift normal arm64 /work/Garden/Screens/PlotView.swift",
  "/work/Garden/Screens/PlotView.swift:12:9: \x1b[1;31merror: \x1b[0mcannot find 'harvest' in scope",
  "/work/Garden/Screens/PlotView.swift:30:5: warning: variable 'x' was never mutated; consider changing to 'let' constant",
  "/work/Garden/Screens/PlotView.swift:12:9: error: cannot find 'harvest' in scope",
  "/work/Garden/Model/Seed.swift:4:1: error: expected declaration",
  "** BUILD FAILED **",
  "",
  "The following build commands failed:",
  "\tCompileSwift normal arm64 /work/Garden/Screens/PlotView.swift",
].join("\n");

const TEST_RUN = [
  "Test Suite 'All tests' started at 2026-01-01 10:00:00.000.",
  "Test Suite 'All tests' passed at 2026-01-01 10:00:00.001.",
  "\t Executed 0 tests, with 0 failures (0 unexpected) in 0.000 (0.000) seconds",
  "✔ Test plotExists() passed after 0.001 seconds.",
  "✘ Test seedsAreSaved() recorded an issue at SeedStoreTests.swift:49:6: Caught error: .missingEntitlement",
  "✘ Test seedsAreSaved() failed after 0.011 seconds with 1 issue.",
  "✘ Test harvestTotals() recorded an issue at HarvestTests.swift:20:9: Expectation failed: (total → 3) == 4",
  "✘ Test harvestTotals() failed after 0.002 seconds with 1 issue.",
  "✘ Test run with 3 tests in 2 suites failed after 0.030 seconds with 2 issues.",
  "** TEST FAILED **",
].join("\n");

test("a build log: the first real error with file and line, repeats folded, the echoed command not mistaken for a failure", () => {
  const r = readLog(BUILD_FAIL, { root: "/work" });
  assert.equal(r.status, "build failed");
  assert.deepEqual(r.errors.map((e) => `${e.file}:${e.line} ${e.message}`), ["Garden/Screens/PlotView.swift:12 cannot find 'harvest' in scope", "Garden/Model/Seed.swift:4 expected declaration"]);
  assert.equal(r.warnings.length, 1);
  assert.deepEqual(r.setup, []);
  assert.match(resultText({ path: "build.log", ...r }), /First error \(of 2\):\n {2}Garden\/Screens\/PlotView\.swift:12: cannot find 'harvest' in scope/);
});

test("a test log: Swift Testing beside an empty XCTest run, and a failure that comes from how it was run", () => {
  const r = readLog(TEST_RUN);
  assert.equal(r.status, "tests failed");
  assert.equal(r.executed, 3);
  assert.equal(r.failedCount, 2);
  assert.equal(r.ranNothing, false);
  assert.deepEqual(r.tests.map((t) => `${t.test} ${t.file}:${t.line}`), ["seedsAreSaved() SeedStoreTests.swift:49", "harvestTotals() HarvestTests.swift:20"]);
  assert.match(r.setup[0].why, /missing entitlement/);
  // the same mix must not read as "no test ran" to redgreen, and an entitlement failure is not a check
  assert.equal(ranNothing({ stdout: TEST_RUN }), false);
  assert.equal(ranNothing({ stdout: "Executed 0 tests, with 0 failures\n** TEST SUCCEEDED **" }), true);
  // a red run whose Swift Testing tests failed on their assertion is evidence, whatever XCTest's empty summary says
  const red = TEST_RUN.replace(/.*missingEntitlement.*\n.*\n/, "");
  assert.equal(notACheck({ exit: 65, stdout: red }), null);
  assert.equal(classify({ exit: 65, stdout: red }, { exit: 0, stdout: "Test run with 3 tests in 2 suites passed after 0.03 seconds.\n** TEST SUCCEEDED **" }).outcome, "proved");
  assert.match(notACheck({ exit: 65, stdout: "Executed 0 tests, with 0 failures\n** TEST FAILED **" }).reason, /no test ran/);
  assert.match(notACheck({ exit: 65, stdout: "✘ Test seedsAreSaved() recorded an issue at SeedStoreTests.swift:49:6: Caught error: .missingEntitlement" }).reason, /entitlement/);
  // XCTest prints a failure as an error on the test's line
  const x = readLog("/w/GardenTests/PlotTests.swift:8: error: -[GardenTests.PlotTests testTotal] : XCTAssertEqual failed: (\"2\") is not equal to (\"3\")\nExecuted 1 test, with 1 failure (1 unexpected) in 0.01 (0.01) seconds\n** TEST FAILED **", { root: "/w" });
  assert.deepEqual([x.status, x.errors.length, x.tests[0].test, x.tests[0].file, x.tests[0].line], ["tests failed", 0, "GardenTests.PlotTests/testTotal", "GardenTests/PlotTests.swift", 8]);
  assert.equal(readLog("Signing for \"Garden\" requires a development team.\n** BUILD FAILED **").status, "could not start");
  assert.match(readLog("partial output").status, /^unknown/);
});

test("slow commands get a long default timeout", () => {
  assert.equal(defaultTimeout("xcodebuild test -scheme Garden"), 1200);
  assert.equal(defaultTimeout(["swift", "test", "--filter", "Plot"]), 600);
  assert.equal(defaultTimeout("npm test"), 120);
});

const KIT = {
  "Package.swift": '// swift-tools-version: 6.0\nimport PackageDescription\nlet package = Package(name: "Kit", targets: [.target(name: "Beds"), .target(name: "Water", dependencies: ["Beds"])])\n',
  "Sources/Beds/Bed.swift": "public struct Bed: Sendable {\n    public var rows: Int\n    public init(rows: Int) { self.rows = rows }\n}\n",
  "Sources/Beds/Planner.swift": `import Foundation

public struct Planner {
    public init() {}
    public func spacing(for bed: Bed, crop: String) -> Int {
        let base = bed.rows * 12
        if crop == "squash" { return base + 24 }
        if crop == "carrot" { return base - 4 }
        if crop == "bean" { return base + 2 }
        if crop == "onion" { return base + 6 }
        return base
    }
}
`,
  "Sources/Water/Schedule.swift": `import Beds

public struct Schedule {
    public init() {}
    public func spacing(for bed: Bed, crop: String) -> Int {
        let base = bed.rows * 12
        if crop == "squash" { return base + 24 }
        if crop == "carrot" { return base - 4 }
        if crop == "bean" { return base + 2 }
        if crop == "onion" { return base + 6 }
        return base
    }
}
`,
  "Sources/Water/Valve.swift": `import Beds

public final class ValveRelay {
    private let valve: Valve
    init(valve: Valve) { self.valve = valve }
    public func open() async throws { try await valve.open() }
    public func close() async throws { try await valve.close() }
    public func level(of bed: Bed) -> Int { valve.level(of: bed) }
}

final class Valve {
    func open() async throws {}
    func close() async throws {}
    func level(of bed: Bed) -> Int { bed.rows }
}
`,
};

test("Swift functions: bodies, enclosing type, access, and one-call forwarding", () => {
  const fns = swiftFunctions(KIT["Sources/Water/Valve.swift"]);
  const relay = fns.filter((f) => f.type?.name === "ValveRelay");
  assert.deepEqual(relay.map((f) => [f.name, f.access, f.forwards]), [["init", "internal", null], ["open", "public", "valve"], ["close", "public", "valve"], ["level", "public", "valve"]]);
  assert.deepEqual(swiftFunctions("protocol Grows {\n    func grow() -> Int\n    var height: Int { get }\n}\n"), []);
  const [a] = swiftFunctions(KIT["Sources/Beds/Planner.swift"]).filter((f) => f.name === "spacing");
  const [b] = swiftFunctions(KIT["Sources/Water/Schedule.swift"]).filter((f) => f.name === "spacing");
  assert.equal(a.body, b.body);
  // string contents count: the same shape with a different crop is not a copy
  const [c] = swiftFunctions(KIT["Sources/Water/Schedule.swift"].replace('"bean"', '"pea"')).filter((f) => f.name === "spacing");
  assert.notEqual(a.body, c.body);
});

test("survey on Swift: duplicated bodies, a forwarding type, and what each module imports", () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "engineer-xcode-survey-")));
  try {
    write(dir, KIT);
    git(dir, "init", "-q", "-b", "main");
    git(dir, "add", ".");
    git(dir, "commit", "-qm", "fixture");
    for (const n of [1, 2]) {
      write(dir, { "Sources/Water/Valve.swift": KIT["Sources/Water/Valve.swift"] + `// ${n}\n`, "Sources/Water/Schedule.swift": KIT["Sources/Water/Schedule.swift"] + `// ${n}\n` });
      git(dir, "commit", "-qam", `change ${n}`);
    }
    const r = survey(dir, {});
    const block = r.duplicates.find((d) => d.kind === "block");
    assert.deepEqual(block.files, ["Sources/Beds/Planner.swift", "Sources/Water/Schedule.swift"]);
    assert.equal(block.largest[0].name, "Planner.spacing / Schedule.spacing");
    const p = r.passThrough.find((x) => x.swift);
    assert.deepEqual([p.swift, p.forwarded, p.exports, p.at], ["class ValveRelay", 3, 3, "Sources/Water/Valve.swift:3"]);
    assert.deepEqual(r.moduleImports.map((x) => [x.from, x.to, x.files, x.using]), [["Water", "Beds", 2, 2]]);
    const text = toText(r);
    assert.match(text, /Water -> Beds: imported in 2 file\(s\), names seen used in 2/);
    assert.match(text, /Swift modules cannot import each other in a loop/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("swift test prints Build complete! first, so the tests that follow decide the status", () => {
  const built = "Building for debugging...\nBuild complete! (3.21s)\n";
  const failed = "✘ Test sum() recorded an issue at SumTests.swift:9:3: Expectation failed: 1 == 2\n✘ Test sum() failed after 0.001 seconds with 1 issue.\n✘ Test run with 1 test in 1 suite failed after 0.002 seconds with 1 issue.\n";
  const passed = "✔ Test run with 4 tests in 1 suite passed after 0.002 seconds.\n";
  assert.equal(readLog(built).status, "built");
  assert.equal(readLog(built + failed).status, "tests failed");
  assert.equal(readLog(built + passed).status, "passed");
  assert.equal(readLog(built + "Fatal error: index out of range\nerror: Exited with unexpected signal code 5\n").status, "tests failed");
});

test("a linker or clang warning is a warning, not the first error", () => {
  const r = readLog("ld: warning: ignoring duplicate libraries: '-lc++'\nclang: warning: argument unused during compilation\nld: symbol(s) not found for architecture arm64\n** BUILD FAILED **\n");
  assert.equal(r.warnings.length, 2);
  assert.deepEqual(r.errors.map((e) => e.message), ["ld: symbol(s) not found for architecture arm64"]);
  assert.deepEqual(readLog("ld: warning: x\n** BUILD SUCCEEDED **\n").errors, []);
});

test("an error line the program printed itself does not fail a run that passed; one after the results does", () => {
  const start = "Build complete! (3s)\nerror: could not reach host, using cache\n";
  assert.equal(readLog(start + "✔ Test run with 4 tests in 1 suite passed after 0.002 seconds.\n").status, "passed");
  const xctest = start + "Test Suite 'All tests' passed at 2026-01-01 10:00:00.001.\n\t Executed 4 tests, with 0 failures (0 unexpected) in 0.000 (0.000) seconds\n";
  assert.equal(readLog(xctest).status, "passed");
  assert.equal(readLog(xctest + "error: Exited with unexpected signal code 11\n").status, "tests failed");
});
