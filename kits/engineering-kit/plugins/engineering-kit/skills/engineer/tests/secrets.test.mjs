import test from "node:test";
import assert from "node:assert/strict";
import { environment, redact, looksSecret } from "../scripts/case.mjs";

test("the default environment withholds credential-like variables and keeps the rest", () => {
  process.env.ENGINEER_TEST_API_KEY = "abcdefgh12345678";
  process.env.ENGINEER_TEST_PLAIN = "kept";
  try {
    const guarded = environment();
    assert.equal(guarded.ENGINEER_TEST_API_KEY, undefined);
    assert.equal(guarded.ENGINEER_TEST_PLAIN, "kept");
    assert.equal(environment("inherit").ENGINEER_TEST_API_KEY, "abcdefgh12345678");
    assert.equal(looksSecret("DATABASE_URL"), true);
    assert.equal(looksSecret("SSH_AUTH_SOCK"), false);
    assert.equal(looksSecret("PATH"), false);
  } finally { delete process.env.ENGINEER_TEST_API_KEY; delete process.env.ENGINEER_TEST_PLAIN; }
});

test("reported output has credentials taken out", () => {
  process.env.ENGINEER_TEST_TOKEN = "s3cr3t-value-123";
  try {
    const out = redact("token s3cr3t-value-123 at postgres://app:hunter2pass@db.example.com/x with Bearer abcdefghijklmnop and ghp_abcdefghijklmnopqrstuvwx");
    assert.ok(!out.includes("s3cr3t-value-123"));
    assert.ok(!out.includes("hunter2pass"));
    assert.ok(!out.includes("abcdefghijklmnop"));
    assert.ok(out.includes("postgres://app:<withheld>@db.example.com/x"));
    assert.equal(redact("total 1999 cents"), "total 1999 cents");
  } finally { delete process.env.ENGINEER_TEST_TOKEN; }
});
