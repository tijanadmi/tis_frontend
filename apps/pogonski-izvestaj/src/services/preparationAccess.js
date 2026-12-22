import { isLogoutStarted, refreshAccessOutcome } from "@tis/api-client/apiFetch";
import { confirmPreparationIdentity } from "./preparationIdentity";

const baseURL = import.meta.env.VITE_BACKEND_URL;
const listeners = new Set();
let snapshot = { status: "checking", identity: null, identityGeneration: 0 };
let authCheckGeneration = 0;
let pending;
let active = false;
let businessReads = new AbortController();
let editSession = new AbortController();

const readIdentity = (path, signal) => fetch(baseURL + path, {
  credentials: "include", cache: "no-store", redirect: "error", signal,
});

function publish(next) {
  if (next.status !== "ready") businessReads.abort();
  else if (businessReads.signal.aborted) businessReads = new AbortController();
  if (snapshot.identityGeneration !== next.identityGeneration) {
    editSession.abort();
    editSession = new AbortController();
  }
  snapshot = next;
  for (const listener of listeners) listener();
}

export const preparationAccess = {
  current: () => snapshot,
  readSignal: () => businessReads.signal,
  editSignal: () => editSession.signal,
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  start() {
    active = true;
    void this.check();
  },
  stop() {
    active = false;
    authCheckGeneration++;
    pending?.abort();
    pending = undefined;
    publish({ status: "checking", identity: null, identityGeneration: snapshot.identityGeneration + 1 });
  },
  async check(renewFirst = false) {
    if (!active || isLogoutStarted() || pending ||
        ["signedOut", "forbidden", "changed"].includes(snapshot.status)) return;
    const generation = ++authCheckGeneration;
    const controller = new AbortController();
    pending = controller;
    publish({ ...snapshot, status: "checking" });
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]);
    const result = await Promise.race([
      confirmPreparationIdentity({
        read: readIdentity,
        renew: refreshAccessOutcome, signal, renewFirst,
      }),
      new Promise(resolve => signal.addEventListener("abort", () => resolve({ status: "temporary" }), { once: true })),
    ]);
    if (generation !== authCheckGeneration || isLogoutStarted()) return;
    pending = undefined;
    const status = result.status === "ready" && snapshot.identity && snapshot.identity !== result.identity
      ? "changed" : result.status;
    if (status === "ready") publish({ ...snapshot, ...result });
    else if (status === "temporary" || status === "unsupported") publish({ ...snapshot, status });
    else publish({ status, identity: null, identityGeneration: snapshot.identityGeneration + 1 });
  },
  async verifyIdentity(access, requestSignal) {
    const timeout = AbortSignal.timeout(15_000);
    const signal = requestSignal ? AbortSignal.any([timeout, requestSignal]) : timeout;
    const result = await confirmPreparationIdentity({ read: readIdentity, renew: async () => "defer", signal });
    if (signal.aborted && requestSignal?.aborted) return false;
    if (snapshot !== access || isLogoutStarted()) return false;
    if (result.status === "ready" && result.identity === access.identity) return true;
    if (result.status === "ready" || result.status === "forbidden") {
      publish({
        status: result.status === "ready" ? "changed" : result.status,
        identity: null, identityGeneration: access.identityGeneration + 1,
      });
    } else {
      void this.check();
    }
    return false;
  },
  report(status, generation) {
    if (snapshot.identityGeneration !== generation || snapshot.status !== "ready") return;
    if (status === 0 || status === 401 || status === 403 || status === 408 || status === 429 || status >= 500) {
      void this.check(status === 401);
    }
  },
  rejectMismatch(access) {
    if (snapshot.identityGeneration !== access.identityGeneration || snapshot.identity !== access.identity) return;
    if (snapshot.status === "ready") this.pause(snapshot);
    void this.check();
  },
  pause(access) {
    if (snapshot === access && access.status === "ready") publish({ ...access, status: "temporary" });
  },
};
