import assert from "node:assert/strict";
import test from "node:test";
import { createPreparationEditSession } from "./preparationEditSession.js";

test("heartbeat authentication refusal preserves the same lease until contact is confirmed", async () => {
  let beats = 0;
  const { session, advance } = fixture({
    async heartbeat(period, sentToken) {
      assert.equal(sentToken, token);
      if (++beats === 1) throw Object.assign(new Error(), { status: 401, code: "unauthenticated" });
      return { period, locked: true, expiresInSeconds: 300 };
    },
  });
  await session.start(june, 1, "2");
  await settle();
  advance(30_000);
  await settle();
  assert.equal(session.getSnapshot().code, "authentication_pending");
  assert.equal(session.canEditNow(june, 1, "2"), false);
  advance(60_000);
  await settle();
  assert.equal(session.canEditNow(june, 1, "2"), true);
  assert.equal(session.getSnapshot().code, null);
});

test("a different authenticated user cannot reacquire a lease for a retained draft", async () => {
  let editor = 1;
  const { session, advance, calls } = fixture({
    readEditor: async () => editor,
    async heartbeat() { throw Object.assign(new Error(), { code: "lock_invalid_or_expired" }); },
  });
  await session.start(june, 1, "2");
  await settle();
  advance(30_000);
  await settle();
  editor = 2;
  await session.recover(june, 1, "2");
  assert.equal(session.getSnapshot().phase, "lost");
  assert.deepEqual(calls.filter(([op]) => ["release", "acquire"].includes(op)), [["acquire", june]]);
});

const june = { year: 2099, month: 6 };
const july = { year: 2099, month: 7 };
const token = "0123456789ABCDEF0123456789ABCDEF";

function pending() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

async function settle() {
  await Promise.resolve();
  await Promise.resolve();
}

function fixture(overrides = {}) {
  let clock = 0;
  let id = 0;
  const timers = new Map();
  const calls = [];
  const session = createPreparationEditSession({
    async acquire(period) {
      calls.push(["acquire", period]);
      return { locked: true, period, lockToken: token, expiresInSeconds: 300 };
    },
    async heartbeat(period, lockToken) {
      calls.push(["heartbeat", period, lockToken]);
      return { locked: true, period, expiresInSeconds: 300 };
    },
    async release(period, lockToken) { calls.push(["release", period, lockToken]); },
    async refreshPoint(period, point) { calls.push(["read", period, point]); },
    async readStatus(period) { calls.push(["status", period]); return { period, locked: false }; },
    statusChanged() {},
    now: () => clock,
    schedule(callback, delay) {
      timers.set(++id, { callback, at: clock + delay });
      return id;
    },
    unschedule: (timer) => timers.delete(timer),
    ...overrides,
  });
  session.attach(true);
  return {
    session, calls,
    jump: (time) => { clock = time; },
    advance(time) {
      for (;;) {
        const next = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
        if (!next || next[1].at > time) break;
        timers.delete(next[0]);
        clock = Math.max(clock, next[1].at);
        next[1].callback();
      }
      clock = time;
    },
  };
}

test("explicit acquire is single flight and fresh data is required for editing", async () => {
  const acquiring = pending();
  const reading = pending();
  let attempts = 0;
  let refreshed;
  const { session } = fixture({
    acquire() { attempts++; return acquiring.promise; },
    refreshPoint(period, point, commission) { refreshed = [period, point, commission]; return reading.promise; },
  });
  assert.equal(session.getSnapshot().phase, "review");
  const result = session.start(june, 1, "2");
  await session.start(june, 1, "2");
  assert.equal(attempts, 1);
  assert.equal(session.canChangePeriod(), false);
  acquiring.resolve({ locked: true, period: june, lockToken: token, expiresInSeconds: 300 });
  await result;
  assert.equal(session.getSnapshot().phase, "verifying");
  assert.deepEqual(refreshed, [june, 1, "2"]);
  reading.resolve();
  await settle();
  assert.equal(session.getSnapshot().phase, "editing");
  assert.equal(JSON.stringify(session.getSnapshot()).includes(token), false);
});

test("switching report points keeps the token; stale point response cannot enable editing", async () => {
  const first = pending();
  const fourth = pending();
  const { session, calls, advance } = fixture({
    refreshPoint(_period, point) { return point === 1 ? first.promise : fourth.promise; },
  });
  await session.start(june, 1, "2");
  session.setPoint(4);
  first.resolve();
  await settle();
  assert.equal(session.getSnapshot().phase, "verifying");
  fourth.resolve();
  await settle();
  assert.equal(session.getSnapshot().readyPoint, 4);
  assert.equal(session.getSnapshot().phase, "editing");
  advance(30_000);
  await settle();
  assert.deepEqual(calls, [["acquire", june], ["heartbeat", june, token]]);
  assert.equal(session.getSnapshot().expiresAt, 330_000);
});

test("waking and going offline block editing without overlapping heartbeat requests", async () => {
  const inflight = pending();
  let calls = 0;
  const { session, advance, jump } = fixture({
    heartbeat(period) {
      calls++;
      return calls === 1 ? inflight.promise : Promise.resolve({ period, locked: true, expiresInSeconds: 300 });
    },
  });
  await session.start(june, 1, "2");
  advance(30_000);
  jump(360_000);
  session.recheck();
  session.setOnline(false);
  assert.equal(calls, 1);
  assert.equal(session.getSnapshot().phase, "uncertain");
  session.setOnline(true);
  inflight.resolve({ period: june, locked: true, expiresInSeconds: 300 });
  await settle();
  assert.equal(session.getSnapshot().phase, "uncertain");
  advance(360_000);
  await settle();
  assert.equal(calls, 2);
  assert.equal(session.getSnapshot().phase, "editing");
});

test("a stalled heartbeat cannot keep editing past the last confirmed expiry", async () => {
  const heartbeat = pending();
  const { session, advance } = fixture({ heartbeat: () => heartbeat.promise });
  await session.start(june, 1, "2");
  advance(300_000);
  assert.equal(session.getSnapshot().phase, "uncertain");
  heartbeat.reject({ code: "lock_invalid_or_expired" });
  await settle();
  assert.equal(session.getSnapshot().phase, "lost");
});

test("unconfirmed acquire cannot be repeated until the wait and a fresh free status", async () => {
  let attempts = 0;
  const { session, jump } = fixture({ async acquire() { attempts++; throw { outcomeUnknown: true }; } });
  await session.start(june, 1, "2");
  await settle();
  assert.equal(session.getSnapshot().phase, "acquire_unknown");
  assert.equal(session.canChangePeriod(), false);
  await session.start(june, 1, "2");
  assert.equal(attempts, 1);
  jump(300_000);
  session.recheck();
  await settle();
  assert.equal(session.getSnapshot().phase, "review");
  assert.equal(attempts, 1);
});

test("unconfirmed release stops editing, keeps the period and requires explicit retry", async () => {
  const releases = [];
  const { session } = fixture({
    async release(period, lockToken) {
      releases.push([period, lockToken]);
      if (releases.length === 1) throw new Error("no response");
    },
  });
  await session.start(june, 1, "2");
  await session.finish(true);
  assert.deepEqual(releases, []);
  await session.finish(false);
  assert.equal(session.getSnapshot().phase, "release_unconfirmed");
  assert.equal(session.canChangePeriod(), false);
  await session.finish(false);
  assert.equal(session.getSnapshot().phase, "review");
  assert.equal(session.canChangePeriod(), true);
  assert.deepEqual(releases, [[june, token], [june, token]]);
});

test("late heartbeat from a finished period cannot reactivate it or modify a later lease", async () => {
  const delayed = pending();
  const { session, advance } = fixture({ heartbeat: () => delayed.promise });
  await session.start(june, 1, "2");
  advance(30_000);
  await session.finish(false);
  await session.start(july, 2, "2");
  delayed.resolve({ period: june, locked: true, expiresInSeconds: 7 });
  await settle();
  assert.equal(session.getSnapshot().phase, "editing");
  assert.deepEqual(session.getSnapshot().period, july);
  assert.equal(session.getSnapshot().expiresAt, 330_000);
});

test("effect detach and attach never release; late acquire after unmount does not start a lease", async () => {
  const { session, calls } = fixture();
  session.detach();
  session.attach(true);
  await session.start(june, 1, "2");
  session.detach();
  session.attach(true);
  await settle();
  assert.equal(session.getSnapshot().phase, "editing");
  assert.equal(calls.some(([name]) => name === "release"), false);

  const delayed = pending();
  const unmounted = fixture({ acquire: () => delayed.promise });
  const starting = unmounted.session.start(june, 1, "2");
  unmounted.session.detach();
  delayed.resolve({ period: june, locked: true, lockToken: token, expiresInSeconds: 300 });
  await starting;
  assert.notEqual(unmounted.session.getSnapshot().phase, "editing");
  assert.deepEqual(unmounted.calls, []);
});

test("failed refresh blocks editing and explicit recheck retries only the read and heartbeat", async () => {
  let reads = 0;
  const { session, calls } = fixture({
    async refreshPoint() {
      reads++;
      if (reads === 1) throw new Error("read unavailable");
    },
  });
  await session.start(june, 1, "2");
  assert.equal(session.getSnapshot().phase, "verifying");
  assert.equal(session.getSnapshot().code, "refresh_failed");
  session.recheck();
  await settle();
  assert.equal(session.getSnapshot().phase, "editing");
  assert.equal(reads, 2);
  assert.deepEqual(calls, [["acquire", june], ["heartbeat", june, token]]);
});

test("edit guard fails synchronously after expiry, loss of connectivity or change of context", async () => {
  const { session, jump } = fixture();
  await session.start(june, 1, "2");
  assert.equal(session.canEditNow(june, 1, "2"), true);
  assert.equal(session.canEditNow(june, 4, "2"), false);
  assert.equal(session.canEditNow(july, 1, "2"), false);
  assert.equal(session.canEditNow(june, 1, "3"), false);
  jump(300_000);
  assert.equal(session.canEditNow(june, 1, "2"), false);
  session.setOnline(false);
  assert.equal(session.canEditNow(june, 1, "2"), false);
});

const saveDraft = { ...june, tipd: 1, commission: "2" };
const saved = { idOperacije: "test-result", izmenjenoDogadjaja: 1, izmenjenoStavki: 0, izmenjenoPolja: 1 };
const noOp = { idOperacije: null, izmenjenoDogadjaja: 0, izmenjenoStavki: 0, izmenjenoPolja: 0 };

test("SAVE is single-flight, pauses new heartbeats and retains the same lock after commit", async () => {
  const pendingSave = pending();
  const sent = [];
  const { session, calls, advance } = fixture({
    submitSave(draft, sentToken) { sent.push([draft, sentToken]); return pendingSave.promise; },
  });
  await session.start(june, 1, "2");
  let confirmed = 0;
  const attempt = session.save(saveDraft, () => { confirmed++; });
  assert.equal(session.getSnapshot().phase, "saving");
  assert.equal(await session.save(saveDraft), null);
  assert.equal(await session.finish(false), false);
  assert.equal(session.canEditNow(june, 1, "2"), false);
  advance(31_000);
  assert.equal(calls.some(([name]) => name === "heartbeat" || name === "release"), false);
  assert.deepEqual(sent, [[saveDraft, token]]);
  pendingSave.resolve(saved);
  assert.deepEqual(await attempt, { result: saved, refreshed: true });
  assert.equal(confirmed, 1);
  assert.equal(session.getSnapshot().phase, "editing");
  assert.deepEqual(calls.filter(([name]) => name === "heartbeat"), [["heartbeat", june, token]]);
});

test("confirmed no-op clears before a failing refetch and retry only reads", async () => {
  let reads = 0;
  let saves = 0;
  let confirmed = 0;
  const { session } = fixture({
    async submitSave() { saves++; return noOp; },
    async refreshPoint() {
      reads++;
      if (reads === 2) {
        assert.equal(confirmed, 1);
        throw new Error("GET unavailable");
      }
    },
  });
  await session.start(june, 1, "2");
  assert.deepEqual(await session.save(saveDraft, () => { confirmed++; }), { result: noOp, refreshed: false });
  assert.equal(session.canEditNow(june, 1, "2"), false);
  assert.equal(await session.refreshForEditing(), true);
  assert.equal(saves, 1);
  assert.equal(session.canEditNow(june, 1, "2"), true);
});

test("SAVE timeout aborts once, leaves outcome unconfirmed and does not retry", async () => {
  let sends = 0;
  const { session, advance } = fixture({
    submitSave(_draft, _token, signal) {
      sends++;
      return new Promise((_resolve, reject) => signal.addEventListener("abort",
        () => reject({ code: "network_error", outcomeUnknown: true }), { once: true }));
    },
  });
  await session.start(june, 1, "2");
  const attempt = session.save(saveDraft);
  advance(120_000);
  await assert.rejects(attempt, { outcomeUnknown: true });
  assert.equal(sends, 1);
});

test("definitive loss blocks SAVE and stale result cannot notify an unmounted page", async () => {
  const lost = fixture({ async submitSave() { throw { code: "lock_invalid_or_expired" }; } });
  await lost.session.start(june, 1, "2");
  await assert.rejects(lost.session.save(saveDraft), { code: "lock_invalid_or_expired" });
  assert.equal(lost.session.getSnapshot().phase, "lost");
  assert.equal(await lost.session.save(saveDraft), null);

  const delayed = pending();
  const { session } = fixture({ submitSave: () => delayed.promise });
  await session.start(june, 1, "2");
  const attempt = session.save(saveDraft, () => assert.fail("notified stale page"));
  session.detach();
  delayed.resolve(saved);
  assert.equal(await attempt, null);
});

test("heartbeat already in flight cannot confirm the session during SAVE", async () => {
  const beat = pending();
  const pendingSave = pending();
  let beats = 0;
  const { session, advance } = fixture({
    heartbeat(period) {
      beats++;
      return beats === 1 ? beat.promise : Promise.resolve({ locked: true, period, expiresInSeconds: 300 });
    },
    submitSave: () => pendingSave.promise,
  });
  await session.start(june, 1, "2");
  advance(30_000);
  const attempt = session.save(saveDraft);
  beat.resolve({ locked: true, period: june, expiresInSeconds: 300 });
  await settle();
  assert.equal(session.getSnapshot().phase, "saving");
  assert.equal(beats, 1);
  pendingSave.resolve(saved);
  await attempt;
  assert.equal(beats, 2);
});

test("A22 A23 A24 abandon only unresolved RELEASE, ignore late heartbeat and timers", async () => {
  const beat = pending();
  const released = pending();
  let beats = 0;
  const { session, advance } = fixture({
    heartbeat() { beats++; return beat.promise; },
    release: () => released.promise,
  });
  const approval = { confirmed: true, hasDraft: false, unknownSave: false, saving: false };
  await session.start(june, 1, "2");
  await settle();
  advance(30000);
  const result = session.finish(false);
  assert.equal(session.abandon(approval), false);
  released.reject(new Error("lost response"));
  assert.equal(await result, false);
  for (const change of [{ confirmed: false }, { hasDraft: true }, { unknownSave: true }, { saving: true }]) {
    assert.equal(session.abandon({ ...approval, ...change }), false);
  }
  assert.equal(session.abandon(approval), true);
  beat.resolve({ period: june, locked: true, expiresInSeconds: 300 });
  await settle();
  session.recheck();
  advance(600000);
  assert.equal(beats, 1);
  assert.equal(session.getSnapshot().phase, "review");
  assert.equal(session.getSnapshot().code, "release_unconfirmed");
});
