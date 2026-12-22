import assert from "node:assert/strict";
import test from "node:test";
import { confirmPreparationIdentity, preparationIdentity } from "./preparationIdentity.js";

const user = { user_id: 7, user_role: ["PGI"] };
const profile = { identityBindingVersion: 1, aktivniProfil: { idUser: 7, idKor: 99 }, aktivnaKomisija: { id: 2 } };

test("requires all three safe, positive IDs and independent central user confirmation", () => {
  assert.equal(preparationIdentity(user, profile), "7:99:2");
  for (const id of [null, undefined, "7", 0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(preparationIdentity({ ...user, user_id: id }, profile), null);
    assert.equal(preparationIdentity(user, { ...profile, aktivniProfil: { idUser: 7, idKor: id } }), null);
    assert.equal(preparationIdentity(user, { ...profile, aktivnaKomisija: { id } }), null);
  }
  assert.equal(preparationIdentity({ ...user, user_id: 8 }, profile), null);
  assert.equal(preparationIdentity({ ...user, user_role: [] }, profile), null);
});

const scenarios = [
  ["both endpoints confirm", [200, 200], "ready"],
  ["central 403", [403], "forbidden"],
  ["profile 403", [200, 403], "forbidden"],
  ["ambiguous profile 409", [200, 409], "forbidden"],
  ["central response unavailable", [503], "temporary"],
  ["profile response unavailable", [200, 503], "temporary"],
  ["network failure", [0], "temporary"],
  ["timeout response", [408], "temporary"],
  ["throttled response", [429], "temporary"],
  ["broken JSON", [200, -1], "temporary"],
  ["incomplete profile", [200, -2], "temporary"],
  ["old backend cannot confirm the binding contract", [200, -3], "unsupported"],
  ["initial 401 then confirmed", [401, 200, 200], "ready", "success"],
  ["401 and failed transport", [401], "temporary", "transport_unknown"],
  ["401 and unavailable renewal", [401], "temporary", "server_error"],
  ["401 and definitive rejection", [401], "signedOut", "rejected"],
  ["401 after successful renewal", [401, 401], "temporary", "success"],
];

for (const [name, replies, expected, renewal] of scenarios) {
  test(name, async () => {
    const sequence = [...replies];
    let renewals = 0;
    const result = await confirmPreparationIdentity({
      async read(path) {
        const status = sequence.shift();
        if (status === 0) throw new TypeError("network");
        if (status === -1) return new Response("{");
        if (status === -2) return Response.json({ identityBindingVersion: 1, aktivnaKomisija: profile.aktivnaKomisija });
        if (status === -3) return Response.json({ ...profile, identityBindingVersion: undefined });
        return Response.json(path.endsWith("komisije") ? profile : user, { status });
      },
      async renew() { renewals++; return renewal; },
      signal: new AbortController().signal,
    });
    assert.equal(result.status, expected);
    if (expected === "ready") assert.equal(result.identity, "7:99:2");
    assert.equal(renewals, renewal ? 1 : 0);
    assert.equal(sequence.length, 0);
  });
}
