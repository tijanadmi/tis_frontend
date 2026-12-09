import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import { backendOrigin, createInterceptor, frontendOrigin, scenarios } from "./interceptor.mjs";

async function fixture(t, status) {
  let received = 0;
  const results = [];
  const server = createServer((_request, response) => {
    received++;
    response.writeHead(status).end();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const commands = [];
  const forwarded = new Set();
  const interceptor = createInterceptor(async (method, params, sessionId) => {
    commands.push([method, params]);
    if (method !== "Fetch.continueRequest" || forwarded.has(params.requestId)) return;
    forwarded.add(params.requestId);
    // Model the browser's single continuation against a real test HTTP server.
    const http = await fetch(`http://127.0.0.1:${server.address().port}/`, { method: "POST" });
    await http.arrayBuffer();
    if (params.interceptResponse) {
      await interceptor.paused({ requestId: params.requestId, responseStatusCode: http.status }, sessionId);
    }
  }, (result) => results.push(result));
  let id = 0;
  const request = (scenario, overrides) => interceptor.paused({
    requestId: String(++id),
    request: { method: "POST", url: backendOrigin + scenarios[scenario].path,
      headers: { Origin: frontendOrigin }, ...overrides },
  }, "session");
  return { request, interceptor, results, commands, received: () => received };
}

for (const [name, { path, expected }] of Object.entries(scenarios)) {
  test(`${name}: interrupts once and forwards exactly ${expected === null ? "zero requests" : "one request"}`, async (t) => {
    const { interceptor, request, results, commands, received } = await fixture(t, expected ?? 200);
    assert.equal(interceptor.arm(name), true);
    assert.equal(interceptor.arm(name), false);
    await request(name);
    assert.equal(received(), expected === null ? 0 : 1);
    assert.deepEqual(results, [{ scenario: name, method: "POST", path, intercepted: 1,
      forwarded: expected === null ? 0 : 1, backendStatus: expected,
      interrupted: true, outcome: "simulated", interception: "off" }]);
    assert.equal(commands.filter(([method]) => method === "Fetch.failRequest").length, 1);
    await request(name);
    assert.equal(received(), expected === null ? 1 : 2);
    assert.equal(results.length, 1);
  });
}

for (const name of ["B", "D"]) {
  test(`${name}: unexpected backend status is delivered unchanged`, async (t) => {
    const { interceptor, request, results, commands, received } = await fixture(t, 409);
    interceptor.arm(name);
    await request(name);
    assert.equal(received(), 1);
    assert.equal(results[0].backendStatus, 409);
    assert.equal(results[0].interrupted, false);
    assert.equal(commands.some(([method]) => method === "Fetch.failRequest"), false);
  });
}

test("OFF is default and disarms; unrelated origins, URLs and methods don't consume an arm", async () => {
  const results = [];
  const calls = [];
  const interceptor = createInterceptor(async (...args) => calls.push(args), (result) => results.push(result));
  const request = (overrides = {}) => interceptor.paused({
    requestId: String(calls.length), request: { method: "POST", url: backendOrigin + scenarios.A.path,
      headers: { origin: frontendOrigin }, ...overrides },
  }, "session");
  await request();
  interceptor.arm("A");
  await request({ headers: { origin: "http://localhost:5100" } });
  await request({ headers: {} });
  await request({ url: "https://example.invalid" + scenarios.A.path });
  await request({ url: backendOrigin + scenarios.C.path });
  await request({ url: backendOrigin + scenarios.A.path + "?x=1" });
  for (const method of ["GET", "OPTIONS", "PUT"]) await request({ method });
  assert.equal(results.length, 0);
  assert.ok(calls.every(([method]) => method === "Fetch.continueRequest"));
  await request();
  assert.equal(results.length, 1);
  interceptor.arm("A");
  interceptor.off();
  await request();
  assert.equal(results.length, 1);
});
