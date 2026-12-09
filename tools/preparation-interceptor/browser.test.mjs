import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import test from "node:test";
import { connectBrowser, launchBrowser } from "./browser.mjs";
import { backendOrigin, createInterceptor, frontendOrigin, patterns, scenarios } from "./interceptor.mjs";

const executable = process.env.PGI_TEST_BROWSER;

async function listen(t, origin, handler) {
  const server = createServer(handler);
  const { hostname, port } = new URL(origin);
  server.listen(Number(port), hostname);
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
}

test("Chromium delivers actual aborts to fetch and forwards original POST only once", { skip: !executable, timeout: 30_000 }, async (t) => {
  let received = 0;
  let status;
  await listen(t, frontendOrigin, (_request, response) => response.writeHead(200).end("Test origin"));
  await listen(t, backendOrigin, (request, response) => {
    if (request.method === "POST") received++;
    response.writeHead(request.method === "OPTIONS" ? 204 : status, {
      "Access-Control-Allow-Origin": frontendOrigin,
      "Access-Control-Allow-Methods": "POST",
      "Access-Control-Allow-Headers": "content-type",
    }).end();
  });
  const browser = await launchBrowser(executable, ["--headless"]);
  t.after(async () => {
    await connection?.close();
    await browser.close();
  });
  const attached = Promise.withResolvers();
  const loaded = Promise.withResolvers();
  let report;
  let connection;
  const interceptor = createInterceptor((...args) => connection.send(...args), (result) => report.resolve(result));
  connection = await connectBrowser(browser.address, async ({ method, params, sessionId }, send) => {
    if (method === "Target.attachedToTarget") {
      await send("Fetch.enable", { patterns }, params.sessionId);
      await send("Page.enable", {}, params.sessionId);
      await send("Runtime.runIfWaitingForDebugger", {}, params.sessionId);
      attached.resolve(params.sessionId);
    } else if (method === "Page.loadEventFired") loaded.resolve();
    else if (method === "Fetch.requestPaused") await interceptor.paused(params, sessionId);
  }, () => {
    attached.reject(new Error("Browser disconnected"));
    loaded.reject(new Error("Browser disconnected"));
    report?.reject(new Error("Interception failed"));
  });
  await connection.send("Target.setAutoAttach", {
    autoAttach: true, waitForDebuggerOnStart: true, flatten: true, filter: [{ type: "page" }],
  });
  const session = await attached.promise;
  await connection.send("Page.navigate", { url: frontendOrigin }, session);
  await loaded.promise;

  for (const [name, mismatch] of [["A", false], ["B", false], ["C", false], ["D", false], ["B", true]]) {
    status = mismatch ? 409 : scenarios[name].expected ?? 200;
    report = Promise.withResolvers();
    const forward = scenarios[name].expected === null ? 0 : 1;
    const before = received;
    const url = backendOrigin + scenarios[name].path;
    const request = async () => (await connection.send("Runtime.evaluate", {
      expression: `fetch(${JSON.stringify(url)}, { method: 'POST', headers: {'Content-Type':'application/json'}, body: '{}' })
        .then(response => response.status, () => 'network-error')`,
      awaitPromise: true, returnByValue: true,
    }, session)).result.value;
    assert.equal(interceptor.arm(name), true);
    assert.equal(await request(), mismatch ? 409 : "network-error");
    const result = await report.promise;
    assert.equal(result.forwarded, forward);
    assert.equal(result.backendStatus, forward ? status : null);
    assert.equal(result.interrupted, !mismatch);
    assert.equal(received, before + forward);
    assert.equal(await request(), status);
    assert.equal(received, before + forward + 1);
  }
});
