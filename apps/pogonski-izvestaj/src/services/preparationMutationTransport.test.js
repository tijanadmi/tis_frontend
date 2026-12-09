import assert from "node:assert/strict";
import test from "node:test";

test("SAVE transport distinguishes a pre-dispatch failure from a lost response after server work", async () => {
  let serverWrites = 0;
  for (const arrived of [false, true]) {
    const fetcher = async () => {
      if (!arrived) throw new TypeError("offline");
      serverWrites++;
      return { status: 200, ok: true, json: async () => { throw new Error("body interrupted"); } };
    };
    await assert.rejects(sendPreparationMutation({ url: "/save", method: "POST", kind: "save", fetcher }),
      { outcomeUnknown: true, code: arrived ? "invalid_response" : "network_error" });
  }
  assert.equal(serverWrites, 1);
});
import { sendPreparationMutation } from "./preparationMutationTransport.js";

const token = "0123456789ABCDEF0123456789ABCDEF";
const operationId = "3f8aa851-95b5-446c-b221-0ac21580e8f8";
const json = (status, payload) => ({ status, ok: status >= 200 && status < 300, json: async () => payload });

function request(kind, method, fetcher) {
  return sendPreparationMutation({
    kind, method, url: "https://test.invalid/mesecni/priprema", body: JSON.stringify({ lockToken: token }), fetcher,
  });
}

test("acquire preserves the exact token and release 204 never parses JSON", async () => {
  const lock = await request("acquire", "POST", async () => json(201, { lockToken: token, locked: true }));
  assert.equal(lock.lockToken, token);
  const released = await request("release", "POST", async (_url, options) => {
    assert.equal(options.credentials, "include");
    assert.equal(options.method, "POST");
    assert.equal(options.redirect, "error");
    assert.equal(JSON.parse(options.body).lockToken, token);
    return { status: 204, ok: true, json: () => assert.fail("204 body parsed") };
  });
  assert.equal(released, undefined);
});

test("401 and ambiguous outcomes never replay or attach error bodies", async () => {
  for (const scenario of [
    { fetch: async () => json(401, { code: "unauthenticated" }), code: "unauthenticated", unknown: false },
    { fetch: async () => json(503, { code: "save_commit_failed", ishod: "unknown", idOperacije: operationId, private: token }),
      code: "save_commit_failed", unknown: true, operationId },
    { fetch: async () => { throw new Error(token); }, code: "network_error", unknown: true },
    { fetch: async () => json(200, { lockToken: token }), code: "invalid_response", unknown: true },
  ]) {
    let calls = 0;
    await assert.rejects(request("save", "POST", async () => {
      calls++;
      return scenario.fetch();
    }), (error) => {
      assert.equal(error.code, scenario.code);
      assert.equal(error.outcomeUnknown, scenario.unknown);
      assert.equal(error.operationId, scenario.operationId ?? null);
      assert.equal(JSON.stringify(error).includes(token), false);
      assert.equal(error.message.includes(token), false);
      return true;
    });
    assert.equal(calls, 1);
  }
});

test("acquire, heartbeat and release never replay an authentication refusal", async () => {
  for (const [kind, method] of [["acquire", "POST"], ["heartbeat", "PUT"], ["release", "POST"]]) {
    let calls = 0;
    await assert.rejects(request(kind, method, async () => {
      calls++;
      return json(401, { code: "unauthenticated" });
    }), { code: "unauthenticated", status: 401, outcomeUnknown: false });
    assert.equal(calls, 1, kind);
  }
});

test("409 conflict exposes only the structured position", async () => {
  const key = { datizv: "2020-03-05T08:12:01", id_s_tipd: 1, id1: "91" };
  await assert.rejects(request("save", "POST", async () => json(409, {
    code: "original_value_conflict",
    konflikti: [{ kljuc: key, id_pi_dd: "9999999999999999999", polje: "opis", original: token }],
  })), (error) => {
    assert.equal(error.outcomeUnknown, false);
    assert.deepEqual(error.conflicts, [{ kljuc: key, id_pi_dd: "9999999999999999999", polje: "opis" }]);
    return true;
  });
});

test("SAVE confirms a no-op only when every counter is zero", async () => {
  const noOp = { idOperacije: null, izmenjenoDogadjaja: 0, izmenjenoStavki: 0, izmenjenoPolja: 0 };
  assert.deepEqual(await request("save", "POST", async () => json(200, noOp)), noOp);
  await assert.rejects(request("save", "POST", async () => json(200, { ...noOp, izmenjenoPolja: 1 })),
    { code: "invalid_response", outcomeUnknown: true });
});

test("SAVE with HTTP 408 is unknown even if a gateway provides a refusal code", async () => {
  let calls = 0;
  await assert.rejects(request("save", "POST", async () => {
    calls++;
    return json(408, { code: "invalid_request" });
  }), { status: 408, outcomeUnknown: true });
  assert.equal(calls, 1);
});

test("an aborted or broken SAVE body cannot establish the outcome", async () => {
  for (const status of [200, 400, 409, 503]) {
    let calls = 0;
    for (const name of ["AbortError", "SyntaxError", "TypeError"]) {
      await assert.rejects(request("save", "POST", async () => {
        calls++;
        return {
          status,
          ok: status === 200,
          async json() { throw new DOMException("Response could not be read", name); },
        };
      }), { status, code: "invalid_response", outcomeUnknown: true, operationId: null });
    }
    assert.equal(calls, 3);
  }
});

test("complete backend SAVE refusals remain known and are not resubmitted", async () => {
  for (const [status, code] of [[400, "invalid_request"], [409, "lock_invalid_or_expired"], [503, "service_unavailable"]]) {
    let calls = 0;
    await assert.rejects(request("save", "POST", async () => {
      calls++;
      return json(status, { code });
    }), { status, code, outcomeUnknown: false });
    assert.equal(calls, 1);
  }
});
