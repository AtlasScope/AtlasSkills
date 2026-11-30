import { test } from "node:test";
import assert from "node:assert/strict";
import { safeHref } from "../scripts/safe-href.mjs";

test("keeps web, mail and relative links", () => {
  for (const h of ["https://x.dev/a", "http://x.dev", "mailto:a@b.c", "#top", "/skills/x", "./a.md", "../b", "notes.md"])
    assert.equal(safeHref(h), h);
});

test("drops executable and unknown schemes, including browser-normalized ones", () => {
  for (const h of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "java\tscript:alert(1)", "java\nscript:alert(1)", "\u0001javascript:alert(1)",
    " javascript:alert(1)", "data:text/html,x", "vbscript:x", "file:///etc/passwd", "foo:bar", ""])
    assert.equal(safeHref(h), null, JSON.stringify(h));
});
