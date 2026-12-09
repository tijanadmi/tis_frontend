import assert from "node:assert/strict";
import test from "node:test";

const unauthorized = () => new Response(null, { status: 401 });
const renewed = () => Response.json({ access_token_expires_at: "2099-07-01T00:00:00Z" });
const isRefresh = (url) => url.endsWith("/tokens/renew_access");

function deferred() {
  let resolve;
  const promise = new Promise((complete) => { resolve = complete; });
  return { promise, resolve };
}

async function setup(t, fetcher) {
  t.mock.method(globalThis, "fetch", fetcher);
  return import(`./apiFetch.js?${encodeURIComponent(t.name)}`);
}

test("GET retries exactly once after successful refresh", async (t) => {
  const calls = [];
  const { apiFetch } = await setup(t, async (url, options) => {
    calls.push([url, options.method]);
    assert.equal(options.credentials, "include");
    return isRefresh(url) ? renewed() : calls.length === 1 ? unauthorized() : new Response();
  });
  assert.equal((await apiFetch("/report")).status, 200);
  assert.deepEqual(calls, [
    ["/report", undefined],
    ["/tokens/renew_access", "POST"],
    ["/report", undefined],
  ]);
});

test("parallel and late 401 responses share one successful refresh", async (t) => {
  const attempts = new Map();
  const refresh = deferred();
  const started = deferred();
  const late = deferred();
  let refreshes = 0;
  const { apiFetch, ensureFreshAccess } = await setup(t, async (url) => {
    if (isRefresh(url)) {
      refreshes++;
      started.resolve();
      return refresh.promise;
    }
    const count = (attempts.get(url) ?? 0) + 1;
    attempts.set(url, count);
    if (count > 1) return new Response();
    return url === "/late" ? late.promise : unauthorized();
  });
  const requests = ["/a", "/b", "/late"].map((url) => apiFetch(url));
  await started.promise;
  const preflight = ensureFreshAccess();
  refresh.resolve(renewed());
  assert.equal(await preflight, true);
  late.resolve(unauthorized());
  assert.deepEqual((await Promise.all(requests)).map(({ status }) => status), [200, 200, 200]);
  assert.equal(refreshes, 1);
  assert.deepEqual([...attempts.values()], [2, 2, 2]);
});

test("canceling one GET while refreshing leaves the shared refresh available", async (t) => {
  const controller = new AbortController();
  const refresh = deferred();
  const started = deferred();
  let canceledAttempts = 0;
  let activeAttempts = 0;
  let refreshes = 0;
  const { apiFetch } = await setup(t, async (url, options) => {
    if (isRefresh(url)) {
      refreshes++;
      assert.equal(options.signal, undefined);
      started.resolve();
      return refresh.promise;
    }
    if (url === "/canceled") {
      canceledAttempts++;
      return unauthorized();
    }
    return ++activeAttempts === 1 ? unauthorized() : new Response();
  });
  const canceled = apiFetch("/canceled", { signal: controller.signal });
  const active = apiFetch("/active");
  await started.promise;
  controller.abort();
  refresh.resolve(renewed());
  assert.equal((await canceled).status, 401);
  assert.equal((await active).status, 200);
  assert.deepEqual([canceledAttempts, activeAttempts, refreshes], [1, 2, 1]);
});

test("failed refresh returns original 401 and permits a later refresh", async (t) => {
  let refreshes = 0;
  let attempts = 0;
  const original = unauthorized();
  t.mock.method(console, "warn", () => {});
  const { apiFetch } = await setup(t, async (url) => {
    if (isRefresh(url)) return ++refreshes === 1 ? unauthorized() : renewed();
    return ++attempts < 3 ? original : new Response();
  });
  assert.equal(await apiFetch("/report"), original);
  assert.equal(attempts, 1);
  assert.equal((await apiFetch("/report")).status, 200);
  assert.deepEqual([attempts, refreshes], [3, 2]);
});
