import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function worker() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  return (await import(workerUrl.href)).default;
}

const env = { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } };
const context = { waitUntil() {}, passThroughOnException() {} };

test("renders the GitGrade mobile app", async () => {
  const response = await (await worker()).fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }), env, context);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /百万码力/);
  assert.doesNotMatch(html, /Your site is taking shape|codex-preview/);
});

test("rejects an invalid GitHub username before calling GitHub", async () => {
  const response = await (await worker()).fetch(new Request("http://localhost/api/github?username=bad--name-"), env, context);
  assert.equal(response.status, 400);
  assert.match(await response.text(), /用户名格式不正确/);
});

test("guards against fabricated zero-commit commentary and preset route progress", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(page, /report\.count === 0 && <section className="roast-card"/);
  assert.match(page, /report\.count > 0 && <>/);
  assert.match(page, /近90天公开证据/);
  assert.doesNotMatch(page, /34%|连续 18 个学习日|工程基础 68|测试习惯 42|部署能力 18/);
});
