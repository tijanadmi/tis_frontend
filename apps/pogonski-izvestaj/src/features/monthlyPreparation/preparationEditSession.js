const heartbeatInterval = 30_000;
const leaseDuration = 300_000;
const saveTimeout = 120_000;

const lostCodes = new Set(["lock_invalid_or_expired", "preparation_forbidden", "ambiguous_profile", "lock_profile_changed"]);
const authCodes = new Set(["unauthenticated", "authentication_pending"]);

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
  acquire, readEditor, heartbeat, release, submitSave, refreshPoint, readStatus, statusChanged,
  now = Date.now, schedule = setTimeout, unschedule = clearTimeout,
}) {
  const listeners = new Set();
  let state = { phase: "review", online: true, readyPoint: null, expiresAt: null, code: null };
  let attached = false;
  let attachmentRevision = 0;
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
    if (session.saving) {
      publish("saving");
    } else if (!online || !session.confirmed || now() >= session.expiresAt) {
      publish("uncertain", online ? (session.authPending ? "authentication_pending" : "lease_unconfirmed") : "offline");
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
    if (online && !heartbeatInFlight && !session.saving) {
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
    return session.readyPoint === requestedPoint;
  }

  async function confirmLease(session, revalidate) {
    if (!current(session) || session.ending || session.lost || session.saving) return;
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
      session.authPending = false;
      session.expiresAt = expiry;
      session.confirmed = online && now() < expiry;
    } catch (error) {
      if (!current(session) || session.ending || session.lost || revision !== session.contactRevision) return;
      session.confirmed = false;
      session.authPending = authCodes.has(error?.code) || error?.status === 401;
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

  async function start(period, requestedPoint, commission, expectedEditor) {
    if (!attached || !online || lease || pendingAcquire || uncertainAcquire) return;
    const attempt = { period: { ...period }, commission };
    pendingAcquire = attempt;
    point = requestedPoint;
    const sentAt = now();
    publish("acquiring");
    try {
      const editor = readEditor ? await readEditor() : null;
      if (!attached || pendingAcquire !== attempt) return;
      if (expectedEditor !== undefined && editor !== expectedEditor) {
        publish("review", "lock_profile_changed");
        return;
      }
      const response = await acquire(attempt.period);
      if (!attached || pendingAcquire !== attempt) return;
      const expiry = confirmedExpiry(response, attempt.period, sentAt);
      lease = {
        ...attempt,
        editor,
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

  function canEditNow(period, requestedPoint, commission) {
    return Boolean(attached && online && state.phase === "editing" && lease?.confirmed &&
      !lease.ending && !lease.lost && !lease.saving && now() < lease.expiresAt &&
      lease.readyPoint === requestedPoint && samePeriod(lease.period, period) && lease.commission === commission);
  }

  async function save(draft, onConfirmed) {
    const session = lease;
    if (!canEditNow(draft, draft.tipd, draft.commission)) return null;
    const revision = attachmentRevision;
    session.saving = true;
    session.contactRevision++;
    session.readRevision++;
    armTimers(session);
    updatePhase(session);

    const abort = new AbortController();
    const timeout = schedule(() => abort.abort(), saveTimeout);
    let result;
    try {
      result = await submitSave(draft, session.token, abort.signal);
    } catch (error) {
      if (!current(session) || revision !== attachmentRevision) return null;
      session.authPending = authCodes.has(error?.code) || error?.status === 401;
      if (lostCodes.has(error?.code) || error?.code === "field_forbidden") {
        session.lost = true;
        session.confirmed = false;
        publish("lost", error.code);
        statusChanged(session.period);
      }
      throw error;
    } finally {
      unschedule(timeout);
      session.saving = false;
      if (current(session) && !session.lost) {
        session.confirmed = false;
        session.nextHeartbeatAt = now();
        if (result) session.readyPoint = null;
        updatePhase(session);
        void confirmLease(session, true);
        armTimers(session);
      }
    }

    if (!current(session) || revision !== attachmentRevision) return null;
    onConfirmed?.(result);
    const refreshed = await loadPoint(session);
    if (!current(session) || revision !== attachmentRevision) return null;
    return { result, refreshed: refreshed === true };
  }

  async function finish(hasDraft) {
    const session = lease;
    if (!attached || !session || session.releasing || session.saving || hasDraft) return false;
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
      return true;
    } catch (error) {
      if (!current(session)) return false;
      publish("release_unconfirmed", error?.code ?? "internal_error");
      statusChanged(session.period);
      return false;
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
    canEditNow,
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
      attachmentRevision++;
      clearTimers();
      if (lease) {
        lease.contactRevision++;
        lease.readRevision++;
      }
      // Effects only own subscriptions and timers. Explicit finish owns release.
    },
    setPoint(nextPoint) {
      if (nextPoint === point || lease?.saving) return;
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
    refreshForEditing() {
      if (!lease || lease.lost || lease.ending || lease.saving) return Promise.resolve(false);
      void confirmLease(lease, true);
      return loadPoint(lease);
    },
    start,
    async recover(period, requestedPoint, commission) {
      const previous = lease;
      if (!previous?.lost || !samePeriod(previous.period, period) || previous.commission !== commission) return;
      try {
        if (readEditor && await readEditor() !== previous.editor) return;
      } catch {
        return;
      }
      if (current(previous) && await finish(false)) await start(period, requestedPoint, commission, previous.editor);
    },
    save,
    finish,
    async checkRelease() {
      const session = lease;
      if (!session || state.phase !== "release_unconfirmed" || session.checkingRelease) return;
      session.checkingRelease = true;
      try {
        const status = await readStatus(session.period);
        if (current(session) && state.phase === "release_unconfirmed" &&
            samePeriod(status?.period, session.period) && status.locked === false) {
          lease = null;
          publish("review");
          statusChanged(session.period);
        }
      } catch {
        // A failed read does not prove that the lease ended.
      } finally {
        session.checkingRelease = false;
      }
    },
    abandon({ confirmed, hasDraft, unknownSave, saving }) {
      if (!attached || !lease || state.phase !== "release_unconfirmed" || lease.releasing ||
          lease.saving || confirmed !== true || hasDraft !== false || unknownSave !== false || saving !== false) return false;
      clearTimers();
      lease = null;
      publish("review", "release_unconfirmed");
      return true;
    },
  };
}
