export function portalClick(event) {
  const target = event.currentTarget.target;
  return !event.defaultPrevented && event.button === 0 && !event.ctrlKey && !event.metaKey &&
    !event.shiftKey && !event.altKey && (!target || target === "_self");
}

export function createNavigationCoordinator() {
  let serial = 0;
  let active = null;
  let leaving = false;
  let blocker;
  const listeners = new Set();
  function update(next) {
    active = next;
    for (const notify of listeners) notify();
  }
  return {
    subscribe(notify) {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    current: () => active,
    requestLocal(action) {
      if (!active) update({ id: ++serial, kind: "local", action });
    },
    request(kind, proceed, reset) {
      if (active) return;
      update({ id: ++serial, kind, proceed, reset });
    },
    observe(state) {
      // Snapshot the first transition synchronously, before React can batch two POPs.
      const next = [...state.blockers.values()].find(item => item.state === "blocked");
      if (next && blocker !== next) {
        blocker = next;
        this.request("router", next.proceed, next.reset);
      }
      if (!next && leaving && active?.kind === "router" && state.navigation.state === "idle" &&
          ![...state.blockers.values()].some(item => item.state === "proceeding")) {
        leaving = false;
        blocker = null;
        update(null);
      }
    },
    cancel(intent) {
      if (!intent || active !== intent || leaving) return;
      (intent.reset ?? blocker?.reset)?.();
      blocker = null;
      update(null);
    },
    complete(intent) {
      if (!intent?.proceed || active !== intent || leaving) return;
      leaving = true;
      intent.proceed();
    },
  };
}
