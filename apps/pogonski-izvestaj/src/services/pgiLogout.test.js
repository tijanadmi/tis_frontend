import test from "node:test";
import assert from "node:assert/strict";
import { createPgiLogout } from "./pgiLogout.js";

test("A26 A29 A30 A31 A32 drain refresh, ignore late 401, probe without replay", async t => {
  const api = await import("../../../../packages/api-client/src/apiFetch.js?controlled");
  const renewal = Promise.withResolvers();
  const late = Promise.withResolvers();
  const calls = [];
  let status = "session_present";
  let state;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push(url);
    if (url === "/late") return late.promise;
    if (url === "/tokens/renew_access") return renewal.promise;
    assert.equal(options.credentials, "include");
    assert.equal(options.cache, "no-store");
    if (url === "/users/logout") {
      assert.equal(options.method, "POST");
      throw new TypeError();
    }
    if (url === "/users/logout-status") return Response.json({ status });
    return new Response(null, { status: 401 });
  });
  const logout = createPgiLogout({ base: "", stopRefresh: api.stopRefreshForLogout,
    publish: value => { state = value; }, signedOut: () => { state = "done"; } });
  const request = api.apiFetch("/late");
  const refresh = api.refreshAccess();
  const pending = logout.start();
  await logout.start();
  assert.deepEqual(calls, ["/late", "/tokens/renew_access"]);
  renewal.resolve(Response.json({ access_token_expires_at: "2099-01-01T00:00:00Z" }));
  await refresh;
  await pending;
  late.resolve(new Response(null, { status: 401 }));
  assert.equal((await request).status, 401);
  assert.equal(await api.refreshAccess(), false);
  assert.equal(await api.ensureFreshAccess(), false);
  assert.equal(state, "present");
  status = "bad";
  await logout.check();
  assert.equal(state, "unknown");
  status = "signed_out";
  await logout.check();
  assert.equal(state, "done");
  assert.deepEqual(calls, ["/late", "/tokens/renew_access",
    "/users/logout", ...Array(3).fill("/users/logout-status")]);
});

test("A31 uncertain refresh cannot confirm logout", async t => {
  let state;
  t.mock.method(globalThis, "fetch", async () => Response.json({ status: "signed_out", message: "Logged out successfully" }));
  await createPgiLogout({ base: "", stopRefresh: async () => "transport_unknown",
    publish: value => { state = value; }, signedOut: () => { state = "done"; } }).start();
  assert.equal(state, "uncertain");
});

test("direct success, probe failure, explicit retry after session_present", async t => {
  const replies = [new Response(null, { status: 503 }),
    new Response("not json"), Response.json({ status: "session_present" }),
    Response.json({ message: "Logged out successfully" })];
  let state;
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push(options.method);
    return replies.shift();
  });
  const logout = createPgiLogout({ base: "", stopRefresh: async () => "none",
    publish: value => { state = value; }, signedOut: () => { state = "done"; } });
  await logout.start();
  assert.equal(state, "unknown");
  await logout.start();
  assert.deepEqual(calls, ["POST", "GET"]);
  await logout.check();
  assert.equal(state, "present");
  await logout.start();
  assert.equal(state, "done");
  assert.deepEqual(calls, ["POST", "GET", "GET", "POST"]);
});

for (const [status, outcome] of [[200, "success"], [401, "rejected"], [503, "server_error"], [0, "transport_unknown"]]) {
  for (const late of [false, true]) {
    test(`K01 refresh ${status || "network"} ${late ? "after" : "before"} timeout`, async t => {
      const api = await import("../../../../packages/api-client/src/apiFetch.js?" + encodeURIComponent(t.name));
      t.mock.timers.enable({ apis: ["setTimeout"] });
      const pending = Promise.withResolvers();
      const calls = [];
      let state;
      t.mock.method(globalThis, "fetch", async url => {
        calls.push(url);
        if (url === "/tokens/renew_access") return pending.promise;
        if (url === "/users/logout") throw new TypeError("lost response");
        return Response.json({ status: "signed_out" });
      });
      const refresh = api.refreshAccess();
      const stopped = api.stopRefreshForLogout();
      const logout = createPgiLogout({ base: "", stopRefresh: () => stopped,
        publish: value => { state = value; }, signedOut: () => { state = "done"; } });
      const running = logout.start();
      if (late) {
        t.mock.timers.tick(15000);
        await running;
        await Promise.all([logout.check(), logout.start(), logout.check()]);
        assert.equal(state, "waiting");
        assert.deepEqual(calls, ["/tokens/renew_access"]);
        assert.equal(await api.refreshAccess(), false);
      }
      if (status) pending.resolve(Response.json({}, { status }));
      else pending.reject(new TypeError("network"));
      assert.equal(await stopped, outcome);
      assert.equal(await refresh, status === 200);
      await running;
      if (late || !status) await logout.check();
      assert.equal(state, status ? "done" : "uncertain_absent");
      assert.deepEqual(calls, ["/tokens/renew_access", ...(!late && status ? ["/users/logout"] : []), "/users/logout-status"]);
      await assert.rejects(api.apiFetch("/business"), { name: "AbortError" });
    });
  }
}

test("K01 late rejection with remaining session requires a new explicit decision", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const gate = Promise.withResolvers();
  let state;
  const calls = [];
  t.mock.method(globalThis, "fetch", async url => {
    calls.push(url);
    return Response.json(url.endsWith("status") ? { status: "session_present" } : { message: "Logged out successfully" });
  });
  const logout = createPgiLogout({ base: "", stopRefresh: () => gate.promise,
    publish: value => { state = value; }, signedOut: () => { state = "done"; } });
  const running = logout.start();
  t.mock.timers.tick(15000);
  await running;
  gate.resolve("rejected");
  await gate.promise;
  await Promise.resolve();
  await Promise.all([logout.check(), logout.check()]);
  assert.equal(state, "present");
  assert.deepEqual(calls, ["/users/logout-status"]);
  await Promise.all([logout.start(), logout.start()]);
  assert.equal(state, "done");
  assert.deepEqual(calls, ["/users/logout-status", "/users/logout"]);
});

test("K01 POST timeout leads only to read-only checks", async t => {
  const calls = [];
  let state;
  t.mock.method(AbortSignal, "timeout", delay => {
    assert.equal(delay, 15000);
    return AbortSignal.abort(new DOMException("timeout", "TimeoutError"));
  });
  t.mock.method(globalThis, "fetch", async (path, options) => {
    calls.push(options.method);
    if (options.method === "POST") options.signal.throwIfAborted();
    return Response.json({ status: "session_present" });
  });
  const logout = createPgiLogout({ base: "", stopRefresh: async () => "none",
    publish: value => { state = value; }, signedOut: () => { state = "done"; } });
  await logout.start();
  await logout.check();
  assert.deepEqual(calls, ["POST", "GET", "GET"]);
  assert.equal(state, "present");
});

test("K01 transport uncertainty never authorizes a new POST or successful exit", async t => {
  const calls = [];
  let state;
  t.mock.method(globalThis, "fetch", async (_, options) => {
    calls.push(options.method);
    return Response.json({ status: calls.length === 1 ? "session_present" : "signed_out" });
  });
  const logout = createPgiLogout({ base: "", stopRefresh: async () => "transport_unknown",
    publish: value => { state = value; }, signedOut: () => { state = "done"; } });
  await logout.start();
  await logout.check();
  assert.equal(state, "uncertain_present");
  await logout.start();
  await logout.check();
  assert.equal(state, "uncertain_absent");
  assert.deepEqual(calls, ["GET", "GET"]);
});
