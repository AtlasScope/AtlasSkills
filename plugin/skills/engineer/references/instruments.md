# Instruments

Read this before running one of Engineer's scripts. `<skill-dir>` is the folder SKILL.md is in.

Eight scripts, Node only: run `node <skill-dir>/scripts/<script>` from inside the repository. Each prints a readable report, or JSON with `--json`. Reach for one when it can change the conclusion; reading the code settles most questions.

- `structure.mjs <path>... [--symbol <name>] [--root <checkout>]`: who depends on a file or export, what it depends on, what generates and runs it, and what it does when it runs, each with file:line; also files that define the same name or repeat its text. Imports are worked out for JavaScript and TypeScript; Swift files are linked by the declarations they name, read from the text, with modules from Xcode targets and the package layout. Reads only.
- `history.mjs <path>...`: how often the paths changed in pinned first-parent history, which files changed with them against how often those change anyway, and whether the current structure explains each pairing. Reads Git objects only.
- `case.mjs <case.json>`: the same steps against a baseline and a candidate (a revision or the working tree), each in a temporary clone, recording exit codes, output, and every project file written, changed, added or deleted. The format is at the top of the script. It isolates files; commands keep the network and the environment.
- `repeat.mjs --run "<cmd>" [--runs <n>] [--fresh] [--parallel <k>]`: the same command many times in a throwaway copy. Says how often it fails, groups the failures by what they look like, and gives the timing spread with the cold run apart. For "is it flaky" and "how slow is it really".
- `bisect.mjs --good <rev> --bad <rev> --run "<cmd>"`: the first commit where the command starts failing, found in a throwaway clone. Checks that good passes and bad fails before it starts, skips commits that cannot be tested, and names the candidates when it cannot narrow to one.
- `redgreen.mjs --run "<test cmd>"`: runs the changed tests on the old code, where they must fail, and on the change, where they must pass. Says when a test passes without the change, and when the failure was not an assertion.
- `xcode.mjs targets` and `xcode.mjs result <log|.xcresult>`: an Xcode project's targets, the Swift files each compiles, what it links and what each shared scheme builds and tests, read from `project.pbxproj` (an ignored, generated one is read from disk and marked so); and what an `xcodebuild` or `swift` build or test run ended in, with the first error and each failed test at file:line, and failures caused by how it ran (signing off, no simulator, packages not resolved) kept apart. Reads only.
- `survey.mjs [path...]`: the whole repository ranked by where change is expensive: files that change often and are intricate, files that change together with nothing connecting them, import cycles, shaky foundations, pass-through modules, duplicates. Ends with where to look first. Reads only.

The copies `case.mjs`, `repeat.mjs`, `bisect.mjs` and `redgreen.mjs` make hold tracked files only. When the command needs installed dependencies, pass `--link node_modules` (or the project's virtual environment; `"link"` in a case file), and call the test runner the project installed, since a launcher such as `npx` downloads one when it finds none. An `xcodebuild` command needs its project in the copy: a generated `.xcodeproj` Git ignores is refused until it is passed with `--copy`. Commands default to 120 seconds, `swift build`/`swift test` to 600 and `xcodebuild` to 1200, since every copy builds cold; `references/swift.md` has the flags that keep those builds offline and unsigned.

Their output is evidence with stated limits. Open the anchors before relying on a finding, and pass on the limits that matter.

