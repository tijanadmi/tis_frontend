const heartbeatInterval = 30_000;
const leaseDuration = 300_000;

const lostCodes = new Set(["lock_invalid_or_expired", "preparation_forbidden", "ambiguous_profile", "unauthenticated"]);

function samePeriod(left, right) {
  return left?.year === right?.year && left?.month === right?.month;
}

function confirmedExpiry(response, period, sentAt) {
  if (response?.locked !== true || !samePeriod(response.period, period) ||
      !Number.isInteger(response.expiresInSeconds) ||
      response.expiresInSeconds < 0 || response.expiresInSeconds > 300) return null;
  // Start at send time so network latency cannot extend the local estimate.
  return sentAt + response.expiresInSeconds * 1000;
}

export function createPreparationEditSession({
  acquire, heartbeat, release, refreshPoint, readStatus, statusChanged,
  now = Date.now, schedule = setTimeout, unschedule = clearTimeout,
}) {
  const listeners = new Set();
  let state = { phase: "review", online: true, readyPoint: null, expiresAt: null, code: null };
  let attached = false;
  let online = true;
  let point = null;
  let lease = null;
  let pendingAcquire = null;
  let uncertainAcquire = null;
  let heartbeatInFlight = false;
  let heartbeatTimer;
  let expiryTimer;

  function publish(phase, code = null) {
    state = {
      phase,
      code,
      online,
      period: lease?.period ?? null,
      commission: lease?.commission ?? null,
      readyPoint: lease?.readyPoint ?? null,
      expiresAt: lease?.expiresAt ?? null,
    };
    for (const listener of listeners) listener();
  }

  function clearTimers() {
    if (heartbeatTimer !== undefined) unschedule(heartbeatTimer);
    if (expiryTimer !== undefined) unschedule(expiryTimer);
    heartbeatTimer = undefined;
    expiryTimer = undefined;
  }

  function current(session) {
    return attached && lease === session;
  }

  function updatePhase(session) {
    if (!current(session) || session.ending || session.lost) return;
    if (!online || !session.confirmed || now() >= session.expiresAt) {
      publish("uncertain", online ? "lease_unconfirmed" : "offline");
    } else {
      publish(session.readyPoint === point ? "editing" : "verifying", session.readCode);
    }
  }

  function armTimers(session) {
    clearTimers();
    if (!current(session) || session.ending || session.lost) return;
    const remaining = session.expiresAt - now();
    if (session.confirmed && remaining <= 0) {
      session.confirmed = false;
      updatePhase(session);
    } else if (session.confirmed) {
      expiryTimer = schedule(() => {
        if (!current(session) || session.ending) return;
        session.confirmed = false;
        updatePhase(session);
      }, remaining);
    }
    if (online && !heartbeatInFlight) {
      heartbeatTimer = schedule(() => {
        void confirmLease(session, false);
      }, Math.max(0, session.nextHeartbeatAt - now()));
    }
  }

  async function loadPoint(session) {
    if (!current(session) || session.ending || session.lost) return;
    const requestedPoint = point;
    const revision = ++session.readRevision;
    session.readyPoint = null;
    session.readCode = null;
    updatePhase(session);
    try {
      await refreshPoint(session.period, requestedPoint, session.commission);
      if (!current(session) || session.ending || session.lost || revision !== session.readRevision) return;
      session.readyPoint = requestedPoint;
    } catch {
      if (!current(session) || session.ending || session.lost || revision !== session.readRevision) return;
      session.readCode = "refresh_failed";
    }
    updatePhase(session);
  }

  async function confirmLease(session, revalidate) {
    if (!current(session) || session.ending || session.lost) return;
    if (revalidate) {
      session.confirmed = false;
      updatePhase(session);
    }
    if (!online || heartbeatInFlight) return;
    heartbeatInFlight = true;
    const revision = session.contactRevision;
    const sentAt = now();
    armTimers(session);
    try {
      const response = await heartbeat(session.period, session.token);
      if (!current(session) || session.ending || session.lost || revision !== session.contactRevision) return;
      const expiry = confirmedExpiry(response, session.period, sentAt);
      if (expiry === null) throw new Error("invalid_heartbeat");
      session.expiresAt = expiry;
      session.confirmed = online && now() < expiry;
    } catch (error) {
      if (!current(session) || session.ending || session.lost || revision !== session.contactRevision) return;
      session.confirmed = false;
      if (lostCodes.has(error?.code)) {
        session.lost = true;
        publish("lost", error.code);
        statusChanged(session.period);
      }
    } finally {
      heartbeatInFlight = false;
      if (current(session) && !session.ending && !session.lost) {
        session.nextHeartbeatAt = revision === session.contactRevision
          ? Math.max(sentAt + heartbeatInterval, now() + 1) : now();
        updatePhase(session);
        armTimers(session);
      } else if (attached && lease && lease !== session) {
        armTimers(lease);
      }
    }
  }

  async function checkUncertainAcquire() {
    const pending = uncertainAcquire;
    if (!attached || !pending || pending.checking || !online) return;
    pending.checking = true;
    try {
      const status = await readStatus(pending.period);
      if (!attached || uncertainAcquire !== pending) return;
      statusChanged(pending.period);
      if (samePeriod(status?.period, pending.period) && status.locked === false && now() >= pending.until) {
        uncertainAcquire = null;
        publish("review");
      }
    } catch {
      // An unreadable status cannot clear a possibly acquired lease.
    } finally {
      pending.checking = false;
    }
  }

  async function start(period, requestedPoint, commission) {
    if (!attached || !online || lease || pendingAcquire || uncertainAcquire) return;
    const attempt = { period: { ...period }, commission };
    pendingAcquire = attempt;
    point = requestedPoint;
    const sentAt = now();
    publish("acquiring");
    try {
      const response = await acquire(attempt.period);
      if (!attached || pendingAcquire !== attempt) return;
      const expiry = confirmedExpiry(response, attempt.period, sentAt);
      lease = {
        ...attempt,
        token: response.lockToken,
        confirmed: expiry !== null && online && now() < expiry,
        expiresAt: expiry ?? sentAt,
        nextHeartbeatAt: expiry !== null && now() < expiry ? sentAt + heartbeatInterval : now(),
        readyPoint: null,
        readCode: null,
        readRevision: 0,
        contactRevision: 0,
      };
      updatePhase(lease);
      armTimers(lease);
      statusChanged(attempt.period);
      void loadPoint(lease);
    } catch (error) {
      if (!attached || pendingAcquire !== attempt) return;
      if (error?.outcomeUnknown) {
        uncertainAcquire = { period: attempt.period, until: now() + leaseDuration };
        publish("acquire_unknown");
        void checkUncertainAcquire();
      } else {
        publish("review", error?.code ?? "internal_error");
        statusChanged(attempt.period);
      }
    } finally {
      if (pendingAcquire === attempt) pendingAcquire = null;
    }
  }

  async function finish(hasDraft) {
    const session = lease;
    if (!attached || !session || session.releasing || hasDraft) return;
    session.ending = true;
    session.releasing = true;
    session.contactRevision++;
    ++session.readRevision;
    clearTimers();
    publish("releasing");
    try {
      await release(session.period, session.token);
      if (!current(session)) return;
      lease = null;
      publish("review");
      statusChanged(session.period);
    } catch (error) {
      if (!current(session)) return;
      publish("release_unconfirmed", error?.code ?? "internal_error");
      statusChanged(session.period);
    } finally {
      session.releasing = false;
    }
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => state,
    canChangePeriod: () => !lease && !pendingAcquire && !uncertainAcquire,
    canEditNow: (period, requestedPoint, commission) => Boolean(
      attached && online && state.phase === "editing" && lease?.confirmed &&
      !lease.ending && !lease.lost && now() < lease.expiresAt &&
      lease.readyPoint === requestedPoint && samePeriod(lease.period, period) && lease.commission === commission,
    ),
    attach(connected) {
      attached = true;
      online = connected;
      if (state.online !== online) publish(state.phase, state.code);
      if (lease && !lease.ending && !lease.lost) {
        armTimers(lease);
        void confirmLease(lease, true);
        if (lease.readyPoint !== point) void loadPoint(lease);
      }
    },
    detach() {
      attached = false;
      clearTimers();
      if (lease) {
        lease.contactRevision++;
        lease.readRevision++;
      }
      // Effects only own subscriptions and timers. Explicit finish owns release.
    },
    setPoint(nextPoint) {
      if (nextPoint === point) return;
      point = nextPoint;
      if (lease) void loadPoint(lease);
    },
    setOnline(connected) {
      online = connected;
      if (state.online !== online) publish(state.phase, state.code);
      if (lease && !lease.ending && !lease.lost) {
        if (!online) {
          lease.contactRevision++;
          lease.confirmed = false;
          updatePhase(lease);
          armTimers(lease);
        } else {
          void confirmLease(lease, true);
          if (lease.readCode) void loadPoint(lease);
        }
      }
      if (online && uncertainAcquire) void checkUncertainAcquire();
    },
    recheck() {
      if (lease && !lease.ending && !lease.lost) {
        void confirmLease(lease, true);
        if (lease.readCode) void loadPoint(lease);
      }
      if (uncertainAcquire) void checkUncertainAcquire();
    },
    start,
    finish,
  };
}
