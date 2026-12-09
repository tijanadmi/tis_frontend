export const frontendOrigin = "http://localhost:5102";
export const backendOrigin = "http://localhost:8081";
export const scenarios = Object.freeze({
  A: { path: "/mesecni/priprema/izmene", expected: null },
  B: { path: "/mesecni/priprema/izmene", expected: 200 },
  C: { path: "/mesecni/priprema/lock/release", expected: null },
  D: { path: "/mesecni/priprema/lock/release", expected: 204 },
});
export const patterns = [...new Set(Object.values(scenarios).map(({ path }) => path))]
  .map((path) => ({ urlPattern: backendOrigin + path, requestStage: "Request" }));

export function createInterceptor(send, report) {
  let armed = null;
  let active = null;

  function finish(run, status, interrupted, outcome) {
    if (run === active) active = null;
    report({
      scenario: run.name, method: "POST", path: run.path, intercepted: 1,
      forwarded: run.forwarded, backendStatus: status ?? null,
      interrupted, outcome, interception: "off",
    });
  }

  return {
    arm(name) {
      if (!Object.hasOwn(scenarios, name) || armed || active) return false;
      armed = { name, ...scenarios[name] };
      return true;
    },
    off() {
      armed = null;
      if (active) active.canceled = true;
    },
    detached(sessionId) {
      if (active?.sessionId === sessionId) finish(active, null, false, "target_closed");
    },
    async paused(event, sessionId) {
      const { requestId, request, responseStatusCode, responseErrorReason } = event;
      const resume = (options = {}) => send("Fetch.continueRequest", { requestId, ...options }, sessionId);
      const interrupt = () => send("Fetch.failRequest", { requestId, errorReason: "Failed" }, sessionId);
      if (responseStatusCode !== undefined || responseErrorReason !== undefined) {
        const run = active;
        if (!run || run.requestId !== requestId || run.sessionId !== sessionId) return resume();
        const interrupted = !run.canceled && responseStatusCode === run.expected;
        if (interrupted) await interrupt();
        else await resume();
        if (active === run) {
          finish(run, responseStatusCode, interrupted,
            run.canceled ? "canceled" : interrupted ? "simulated" : "unexpected_backend_result");
        }
        return;
      }

      const origin = Object.entries(request.headers ?? {})
        .find(([name]) => name.toLowerCase() === "origin")?.[1];
      if (!armed || request.method !== "POST" || origin !== frontendOrigin ||
          request.url !== backendOrigin + armed.path) return resume();

      const run = { ...armed, requestId, sessionId, forwarded: 0 };
      armed = null;
      active = run;
      if (run.expected === null) {
        await interrupt();
        if (active === run) finish(run, null, true, "simulated");
      } else {
        // Continue the original browser request. A second HTTP client is never used.
        run.forwarded = 1;
        await resume({ interceptResponse: true });
      }
    },
  };
}
