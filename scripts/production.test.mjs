import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const template = readFileSync(new URL("../production/site.yml", import.meta.url), "utf8");
const source = template.split("FunctionCode: |")[1].split("\n  Distribution:")[0];
const code = source.replace("import cf from 'cloudfront';", "");

test("only the homepage tracks latest and each installed version keeps its own files", async () => {
  let version;
  const store = {
    exists: async (key) => key === "latest" && !!version,
    get: async () => version,
  };
  const handler = runInNewContext(`${code}\nhandler`, { cf: { kvs: () => store } });
  const route = (uri, querystring = {}) => handler({ request: { uri, querystring } });
  assert.equal((await route("/")).statusCode, 503);
  version = "v1";
  const first = await route("/");
  assert.equal(first.statusCode, 302);
  assert.equal(first.headers.location.value, "/v1/");
  assert.equal(first.headers["cache-control"].value, "no-store");
  version = "v2";
  assert.equal((await route("/")).headers.location.value, "/v2/");
  assert.equal((await route("/v1")).headers.location.value, "/v1/");
  assert.equal((await route("/v1/")).uri, "/v1/index.html");
  assert.equal((await route("/v1/sw.js")).uri, "/v1/sw.js");
  assert.equal((await route("/v1/assets/code.js")).uri, "/v1/assets/code.js");
  const starter = await route("/", { starter: { value: "farm" } });
  assert.equal(starter.headers.location.value, "/v2/?starter=farm");
  assert.equal((await route("/v01")).statusCode, 404);
  version = "//example.com";
  assert.equal((await route("/")).statusCode, 503);
});
