import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, cleanPath, referrerHost } from "../lib/visits.ts";

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";

// The visitor id is set by default only outside the EU, EEA, UK and Switzerland, never against an opt-out or GPC.
test("the id waits for a yes where the law asks, and stops for any opt-out", () => {
  const d = (o) => decide({ ua: UA, gpc: false, country: "US", choice: undefined, ...o });
  assert.equal(d({}), "record");
  assert.equal(d({ country: "JP" }), "record");
  for (const country of ["DE", "FR", "IE", "NO", "IS", "LI", "GB", "CH", "RE", null]) {
    assert.equal(d({ country }), "ask", `${country} asks first`);
    assert.equal(d({ country, choice: "1" }), "record", `${country} after a yes`);
  }
  assert.equal(d({ choice: "0" }), "skip", "Do not track me");
  assert.equal(d({ country: "DE", choice: "0" }), "skip", "a no is not asked again");
  assert.equal(d({ gpc: true }), "skip", "Global Privacy Control");
  assert.equal(d({ gpc: true, choice: "1" }), "skip", "GPC wins over an earlier yes");
  for (const ua of [null, "", "Googlebot/2.1 (+http://www.google.com/bot.html)", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0 Safari/537.36", "curl/8.4.0"]) {
    assert.equal(d({ ua }), "skip", `bot: ${ua}`);
  }
});

test("only a bare path and another site's host name are kept", () => {
  assert.equal(cleanPath("/prompts/a?q=my+email@example.com#x"), "/prompts/a");
  assert.equal(cleanPath("//evil.example/x"), null);
  assert.equal(cleanPath("https://x.example/"), null);
  assert.equal(cleanPath(42), null);
  assert.equal(referrerHost("https://news.ycombinator.com/item?id=1", "www.atlasscope.dev"), "news.ycombinator.com");
  assert.equal(referrerHost("https://www.atlasscope.dev/skills", "www.atlasscope.dev"), null);
  assert.equal(referrerHost("https://atlasscope.dev/", "www.atlasscope.dev"), null);
  assert.equal(referrerHost("javascript:alert(1)", "www.atlasscope.dev"), null);
  assert.equal(referrerHost("", "www.atlasscope.dev"), null);
});
