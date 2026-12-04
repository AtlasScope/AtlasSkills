// What structure.mjs can say about Swift without compiling it. Swift has no file imports: a file sees every
// declaration in its own module and whatever the modules it imports make public, so "who depends on this file"
// is "who names what it declares". This reads declarations and names from the text and links them by the rules
// the language states, and nothing more:
//   - a declaration at the top level of a file (class, struct, enum, actor, protocol, typealias, func, macro)
//     that is not private or fileprivate can be named from other files
//   - by a file in the same module, or by a file that imports that module (an internal declaration only through
//     `@testable import`)
// A module is known from an Xcode project's target membership (xcode.mjs reads project.pbxproj; a file in two
// targets is in both modules), else from the Swift Package Manager layout (Sources/<Module>/ and Tests/<Module>/).
// A file neither places is linked by name alone, and the link says so.
//   - a member declared directly inside an `extension` block links the files that call it as `.name`, but only when
//     no other file in the repository declares a member of that name in any type, so the name alone settles it
// Not seen: other members reached through a value (`client.fetch()` says nothing about the file that declares
// `fetch` inside the type's own body), extensions of types from other packages, operators, overloads, macros'
// expansions, `#if` branches, Objective-C, and which of two same-named declarations the compiler would pick.

const P = { dirname: (p) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "") };
export const SWIFT = /\.swift$/;
const DECL = new Set(["class", "struct", "enum", "actor", "protocol", "typealias", "func", "macro", "extension"]);
const KEYWORDS = new Set("associatedtype class deinit enum extension fileprivate func import init inout internal let open operator private precedencegroup protocol public rethrows static struct subscript typealias var break case catch continue default defer do else fallthrough for guard if in repeat return throw switch where while Any as await false is nil self Self super throws true try actor async some any final lazy weak unowned mutating nonmutating override required convenience dynamic indirect isolated nonisolated consuming borrowing package macro get set willSet didSet".split(" "));

/** Swift source with comments and string contents blanked out, line for line. Nested block comments, multi-line and raw strings are handled; interpolated code inside a string is blanked with it. With keepStrings, string literals stay as they are and only comments are blanked. */
export function swiftCode(src, { keepStrings = false } = {}) {
  let out = "", i = 0;
  const n = src.length;
  const blank = (s) => s.replace(/[^\n]/g, " ");
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === "/" && d === "/") { let j = i; while (j < n && src[j] !== "\n") j++; out += blank(src.slice(i, j)); i = j; continue; }
    if (c === "/" && d === "*") {
      let j = i + 2, depth = 1;
      while (j < n && depth) { if (src[j] === "/" && src[j + 1] === "*") { depth++; j += 2; } else if (src[j] === "*" && src[j + 1] === "/") { depth--; j += 2; } else j++; }
      out += blank(src.slice(i, j)); i = j; continue;
    }
    if (c === '"' || (c === "#" && /^#+"/.test(src.slice(i, i + 8)))) {
      let hashes = 0, j = i;
      while (src[j] === "#") { hashes++; j++; }
      const multi = src.startsWith('"""', j), open = multi ? '"""' : '"', close = open + "#".repeat(hashes);
      j += open.length;
      for (;;) {
        if (j >= n) break;
        if (!hashes && src[j] === "\\") { j += 2; continue; }
        if (src.startsWith(close, j)) { j += close.length; break; }
        if (!multi && src[j] === "\n") break; // an unterminated literal: stop at the line end
        j++;
      }
      out += keepStrings ? src.slice(i, j) : blank(src.slice(i, j)); i = j; continue;
    }
    out += c; i++;
  }
  return out;
}

/** The declarations a Swift file makes at its top level, the modules it imports, and where it first names each identifier. */
export function swiftScan(src) {
  const code = swiftCode(src), decls = [], imports = [], names = new Map(), calls = new Map(), members = [], memberUses = new Map();
  let lastDecl = null, inExtension = false, inBody = false, memberPending = false, memberAccess = null;
  let depth = 0, line = 1, i = 0, prev = "", pending = null, access = null, testable = false, statement = true;
  const n = code.length;
  while (i < n) {
    const c = code[i];
    if (c === "\n") { line++; i++; if (depth === 0) { statement = true; } continue; }
    if (c === "{" || c === "(" || c === "[") { if (c === "{" && depth === 0) { inExtension = lastDecl === "extension"; inBody = lastDecl !== null; lastDecl = null; } depth++; prev = c; i++; pending = null; memberPending = false; continue; }
    if (c === "}" || c === ")" || c === "]") { depth = Math.max(0, depth - 1); if (!depth) inExtension = inBody = false; prev = c; i++; continue; }
    if (c === "@") { const m = /^@\w+/.exec(code.slice(i, i + 40)); if (m) { if (depth === 0 && m[0] === "@testable") testable = true; i += m[0].length; prev = "@"; continue; } }
    if (/[A-Za-z_]/.test(c)) {
      let j = i + 1;
      while (j < n && /\w/.test(code[j])) j++;
      const word = code.slice(i, j), member = prev === ".";
      i = j;
      if (member && !memberUses.has(word)) memberUses.set(word, line);
      if (inBody && depth === 1 && !member) {
        if (memberPending) { if (memberAccess !== "private" && memberAccess !== "fileprivate") members.push({ name: word, line, extension: inExtension }); memberPending = false; memberAccess = null; prev = word; continue; }
        if (word === "func" || word === "var" || word === "let") { memberPending = true; prev = word; continue; }
        if (["private", "fileprivate", "internal", "package", "public", "open"].includes(word)) { memberAccess = word; prev = word; continue; }
        if (!["static", "class", "mutating", "nonisolated", "final", "override", "nonmutating"].includes(word)) memberAccess = null;
      }
      if (depth === 0 && !member) {
        if (pending === "import") {
          // `import Module`, `import struct Module.Name`, `import Module.Submodule`
          if (!["struct", "class", "enum", "protocol", "typealias", "func", "let", "var"].includes(word)) { imports.push({ module: word, testable, line }); pending = "imported"; testable = false; }
          prev = word; continue;
        }
        if (pending === "imported") { prev = word; if (statement) pending = null; else continue; }
        if (pending && DECL.has(pending)) {
          if (pending === "extension") { if (!names.has(word)) names.set(word, line); }
          else decls.push({ name: word, kind: pending, line, access: access || "internal" });
          pending = null; access = null; prev = word; continue;
        }
        if (word === "import") { pending = "import"; prev = word; statement = false; continue; }
        if (DECL.has(word)) { pending = word; lastDecl = word; prev = word; statement = false; continue; }
        if (["private", "fileprivate", "internal", "package", "public", "open"].includes(word)) { access = word; prev = word; statement = false; continue; }
      }
      statement = false;
      if (!member && !KEYWORDS.has(word) && !names.has(word)) names.set(word, line);
      if (!member && code[i] === "(" && !calls.has(word)) calls.set(word, line);
      prev = word;
      continue;
    }
    if (!/\s/.test(c)) { prev = c; if (c === ";" && depth === 0) { access = null; pending = null; } }
    i++;
  }
  return { decls: decls.filter((d) => d.access !== "private" && d.access !== "fileprivate"), imports, names, calls, members, memberUses };
}

/** The module a file belongs to by the Swift Package Manager layout, or null when the layout does not say. */
export function swiftModule(file) {
  const m = /(?:^|\/)(?:Sources|Tests|Plugins)\/([^/]+)\/[^/]+/.exec(file);
  return m ? m[1] : null;
}

/** The modules a file is compiled into: its Xcode targets (modules: Map from xcode.mjs xcodeModules), else the package layout; null when neither says. */
export function modulesOf(file, modules = null) {
  return modules?.get(file) || (swiftModule(file) ? [swiftModule(file)] : null);
}

/**
 * "uses" edges between Swift files: { kind, from: the declaring file, to: the file that names it, line, basis, names }.
 * scans: Map<file, swiftScan result>.
 */
export function swiftEdges(scans, { modules = null } = {}) {
  const modsOf = (f) => modulesOf(f, modules);
  const label = (list) => list.join("/");
  const byName = new Map();
  for (const [file, s] of scans) for (const d of s.decls) { if (!byName.has(d.name)) byName.set(d.name, []); byName.get(d.name).push({ file, ...d }); }
  // a member name one file declares in an extension and no other file declares as a member of anything
  const memberHome = new Map();
  for (const [file, s] of scans) for (const m of s.members || []) memberHome.set(m.name, (memberHome.has(m.name) && memberHome.get(m.name) !== file) || !m.extension || m.name.length < 6 ? null : file);
  const edges = [];
  for (const [user, s] of scans) {
    const mine = modsOf(user), imported = new Map(s.imports.map((x) => [x.module, x]));
    const found = new Map();
    for (const [name, line] of s.names) {
      for (const d of byName.get(name) || []) {
        if (d.file === user) continue;
        // a function is used where it is called; its name alone is as likely an argument label
        if ((d.kind === "func" || d.kind === "macro") && !s.calls?.has(name)) continue;
        const theirs = modsOf(d.file), shared = theirs && mine ? theirs.filter((m) => mine.includes(m)) : [];
        let basis;
        if (theirs && !shared.length) {
          const via = theirs.find((m) => imported.has(m)), imp = via && imported.get(via);
          if (!imp || (!imp.testable && !["public", "open", "package"].includes(d.access))) continue;
          basis = `${imp.testable ? "@testable import" : "import"} ${via}`;
        } else if (theirs) basis = `same module ${label(shared)}`;
        else if (!mine || P.dirname(user) === P.dirname(d.file)) basis = "matched by name; the module is not known from the layout";
        else continue;
        if (!found.has(d.file)) found.set(d.file, { kind: "uses", from: d.file, to: user, line, basis, names: [] });
        const e = found.get(d.file);
        e.names.push({ imported: name, local: name, line });
        if (line < e.line) e.line = line;
      }
    }
    for (const [name, line] of s.memberUses || []) {
      const home = memberHome.get(name);
      if (!home || home === user || found.has(home)) continue;
      const theirs = modsOf(home);
      if (theirs && !(mine && theirs.some((m) => mine.includes(m))) && !theirs.some((m) => imported.has(m))) continue;
      found.set(home, { kind: "uses", from: home, to: user, line, basis: "a member only that file declares", names: [{ imported: `.${name}`, local: name, line }] });
    }
    for (const e of found.values()) { e.basis = `names ${e.names.slice(0, 3).map((x) => x.imported).join(", ")}${e.names.length > 3 ? ` and ${e.names.length - 3} more` : ""}; ${e.basis}`; edges.push(e); }
  }
  return edges;
}

// ------------------------------------------------------------------------------- bodies, for survey.mjs

const TOKEN = /#*"""[\s\S]*?"""#*|#*"(?:[^"\\\n]|\\.)*"#*|[A-Za-z_]\w*|\d[\w.]*|->|\S/g;
const STOP = new Set(["func", "var", "let", "case", "init", "deinit", "subscript", "struct", "class", "enum", "actor", "protocol", "extension", "typealias", "}"]);
const TYPE = new Set(["class", "struct", "enum", "actor", "extension", "protocol"]);

/** Swift tokens with line numbers: identifiers, numbers, whole string literals and single punctuation. Comments are gone. */
export function swiftTokens(src) {
  const code = swiftCode(src, { keepStrings: true }), toks = [];
  let line = 1, last = 0;
  for (const m of code.matchAll(TOKEN)) {
    for (let k = last; k < m.index; k++) if (code[k] === "\n") line++;
    toks.push({ v: m[0], line });
    for (const ch of m[0]) if (ch === "\n") line++;
    last = m.index + m[0].length;
  }
  return toks;
}

/**
 * Functions and initializers with a body, each with: name, line, endLine, the enclosing type (top-level class,
 * struct, enum, actor or extension), its access, the body's tokens joined (for comparing copies), its size, and
 * `forwards`: the receiver when the whole body is one call on it (`return try await inner.load(id)`), else null.
 */
export function swiftFunctions(src) {
  const toks = swiftTokens(src), out = [];
  const close = (k) => { let d = 0; for (let j = k; j < toks.length; j++) { const v = toks[j].v; if (v === "{" || v === "(" || v === "[") d++; else if (v === "}" || v === ")" || v === "]") { d--; if (!d) return j; } } return toks.length - 1; };
  // the top-level types, by token range
  const types = [];
  for (let k = 0, depth = 0; k < toks.length; k++) {
    const v = toks[k].v;
    if (v === "{") { depth++; continue; }
    if (v === "}") { depth--; continue; }
    if (depth === 0 && TYPE.has(v) && toks[k + 1] && /^[A-Za-z_]/.test(toks[k + 1].v)) {
      let j = k + 1;
      while (j < toks.length && toks[j].v !== "{" && !(STOP.has(toks[j].v) && j > k + 1)) j++;
      if (toks[j]?.v === "{") { const end = close(j); types.push({ kind: v, name: toks[k + 1].v, line: toks[k].line, from: j, to: end }); k = end; }
    }
  }
  const typeAt = (k) => types.find((t) => k > t.from && k < t.to) || null;
  for (let k = 0; k < toks.length; k++) {
    const v = toks[k].v;
    if (v !== "func" && v !== "init") continue;
    if (v === "init" && toks[k - 1]?.v === ".") continue;
    const name = v === "func" ? toks[k + 1]?.v : "init";
    // the body is the first brace outside parentheses, unless the declaration ends first (a protocol requirement)
    let j = k + 1, paren = 0;
    for (; j < toks.length; j++) {
      const t = toks[j].v;
      if (t === "(" || t === "[") paren++;
      else if (t === ")" || t === "]") paren--;
      else if (!paren && t === "{") break;
      else if (!paren && j > k + 1 && (STOP.has(t) || t === "@")) { j = -1; break; }
    }
    if (j < 0 || j >= toks.length) continue;
    const end = close(j), body = toks.slice(j + 1, end).map((t) => t.v);
    let access = "internal";
    for (let b = k - 1; b >= 0 && b >= k - 6 && toks[b].line === toks[k].line; b--) { const t = toks[b].v; if (["private", "fileprivate", "internal", "package", "public", "open"].includes(t)) { access = t; break; } if (t === "}" || t === "{" || t === ";") break; }
    // one call on a receiver: [return] [try[?!]] [await] [self .] recv . member ( ... )
    let forwards = null, b = 0;
    if (body[b] === "return") b++;
    if (body[b] === "try") { b++; if (body[b] === "?" || body[b] === "!") b++; }
    if (body[b] === "await") b++;
    if (body[b] === "self" && body[b + 1] === ".") b += 2;
    if (/^[a-z_]\w*$/.test(body[b] || "") && body[b + 1] === "." && /^\w+$/.test(body[b + 2] || "")) {
      let c = b + 3;
      while (body[c] === "." && /^\w+$/.test(body[c + 1] || "")) c += 2;
      if (body[c] === "(") {
        let d = 0, e = c;
        for (; e < body.length; e++) { if (body[e] === "(") d++; else if (body[e] === ")") { d--; if (!d) break; } }
        if (e === body.length - 1) forwards = body[b];
      }
    }
    const type = typeAt(k);
    out.push({ name, line: toks[k].line, endLine: toks[end].line, type: type ? { kind: type.kind, name: type.name, line: type.line } : null, access, body: body.join("\u0001"), size: body.length, forwards });
  }
  return out;
}
