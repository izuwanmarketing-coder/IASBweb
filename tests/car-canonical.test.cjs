const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const code = fs.readFileSync(path.join(__dirname, "..", "_worker.js"), "utf8")
  .replace("export default {", "const worker = {");
const template = fs.readFileSync(path.join(__dirname, "..", "car.html"), "utf8");

async function serve(route, { method = "GET", status = 200, type = "text/html; charset=utf-8", staticOnly = false } = {}) {
  let calls = 0;
  const request = new Request("https://example.com" + route, { method });
  const asset = new Response(template, { status, headers: { "Content-Type": type } });
  const env = { ASSETS: { fetch(input) {
    assert.equal(input, request);
    calls++;
    return asset;
  } } };
  // Record the two mutations. The actual HTML parser is checked on Pages preview.
  const edits = [];
  class HTMLRewriter {
    on(selector, handler) {
      assert.equal(selector, 'head meta[property="og:url"]');
      assert.equal(template.match(/<meta property="og:url"/g).length, 1);
      assert.doesNotMatch(template, /<link rel="canonical"/);
      this.handler = handler;
      return this;
    }
    transform(response) {
      this.handler.element({
        setAttribute(name, value) { edits.push([name, value]); },
        before(content, options) { edits.push([content, options.html]); }
      });
      return response;
    }
  }
  const context = { request, env, URL, HTMLRewriter: staticOnly ? undefined : HTMLRewriter };
  assert.equal(await vm.runInNewContext(code + "\nworker.fetch(request,env)", context), asset);
  assert.equal(calls, 1);
  return edits;
}

test("Vehicle GET supplies clean canonical and OG URL before inventory loads", async () => {
  for (const id of ["475", "459", "471"]) {
    const url = "https://izuwanautomobile.com/car?id=" + id;
    assert.deepEqual(await serve("/car?utm_source=demo&id=" + id + "&ref=sample"), [
      ["content", url], ['<link rel="canonical" href="' + url + '">', true]
    ]);
  }
});

test("Unresolved, ambiguous and unrelated routes keep the original response", async () => {
  for (const route of ["/car", "/inventory?id=475", "/car.html?id=475", "/car?source=1",
    "/car?id=475&source=1", "/car?id=475&id=459", "/car?id=sheet%3ADEMO", "/car?id=-1",
    "/car?id=0", "/car?id=0475", "/car?id=12345678901", "/car?id=475%22", "/car?id="]) {
    assert.deepEqual(await serve(route), [], route);
  }
});

test("Vehicle rewriting requires a successful HTML GET and the Pages runtime", async () => {
  for (const options of [{method:"HEAD"}, {method:"POST"}, {status:301}, {status:404},
    {status:503}, {type:"application/json"}, {staticOnly:true}]) {
    assert.deepEqual(await serve("/car?id=475", options), []);
  }
});
