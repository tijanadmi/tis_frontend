// These requests must never enter the shared refresh-and-replay path.
const timeoutMs = 15_000;
const settled = new Set(["none", "success", "rejected", "server_error", "http_error"]);

export function createPgiLogout({ base, stopRefresh, publish, signedOut }) {
  let state = "idle";
  let renewal = "pending";

  function update(next) {
    state = next;
    publish(next);
  }

  async function request(path, method = "GET") {
    const response = await fetch(base + path, {
      method, credentials: "include", cache: "no-store", redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.status !== 200) throw new Error("logout_unconfirmed");
    return response.json();
  }

  async function check() {
    if (!["unknown", "present", "waiting", "uncertain", "uncertain_present", "uncertain_absent"].includes(state)) return;
    if (renewal === "pending") return update("waiting");
    update("checking");
    let result;
    try {
      result = await request("/users/logout-status");
    } catch {
      // No proof of cookie removal. A new probe requires an explicit click.
    }
    if (!settled.has(renewal)) {
      if (result?.status === "session_present") return update("uncertain_present");
      if (result?.status === "signed_out") return update("uncertain_absent");
      return update("uncertain");
    }
    if (result?.status === "signed_out") return signedOut();
    update(result?.status === "session_present" ? "present" : "unknown");
  }

  async function start() {
    if (state !== "idle" && state !== "present") return;
    const first = state === "idle";
    update("sending");
    if (first) {
      // Keep observing the real renewal even after the UI stops waiting.
      let timer;
      const completion = stopRefresh().catch(() => "transport_unknown").then(outcome => {
        renewal = outcome;
        if (state === "waiting") update(settled.has(outcome) ? "unknown" : "uncertain");
      });
      const timeout = new Promise(resolve => { timer = setTimeout(resolve, timeoutMs); });
      await Promise.race([completion, timeout]);
      clearTimeout(timer);
      if (renewal === "pending") return update("waiting");
    }
    if (!settled.has(renewal)) return update("uncertain");
    try {
      const result = await request("/users/logout", "POST");
      if (result?.message === "Logged out successfully") return signedOut();
    } catch {
      // Loss of the response cannot justify a second POST.
    }
    update("unknown");
    await check();
  }
  return { start, check };
}
