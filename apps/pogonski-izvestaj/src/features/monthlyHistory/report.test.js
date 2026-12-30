import test from "node:test";
import assert from "node:assert/strict";
import { historyFilters, groupEvents, detailParams, displayValue, historyKey, reportRow, changeTime, changesByTarget, nextOffsets } from "./report.js";

test("Belgrade clock, midnight, winter and summer without fractions", () => {
  assert.equal(changeTime("2026-01-01T23:00:00.123456Z"), "02.01.2026 00:00:00");
  assert.equal(changeTime("2026-07-05T12:04:09.999999Z"), "05.07.2026 14:04:09");
});

test("physical and shared changes in the same operation remain separate", () => {
  const changes = changesByTarget([{ izmene: [
    { obuhvat:"dogadjaj" }, { obuhvat:"stavka", idPiDd:"9007199254740993" },
    { obuhvat:"stavka", idPiDd:"9007199254740992" },
  ] }]);
  assert.equal(changes.size, 3);
  assert.equal(changes.get(null).length, 1);
  const event = { kljuc:{ datizv:"2099-07-05T01:01:01", tipd:3, id1:"5" }, zaglavlje:{}, stavke:[{},{}] };
  const row = reportRow(event, { id2:null, red:{ vrepoc:"11:30" } }, 1);
  assert.equal(row.id2, null);
  assert.equal(row.datizv, "05.07.2099");
  assert.equal(row.vrepoc, "11:30");
  assert.deepEqual(nextOffsets({3:4}, [event, { kljuc:{tipd:4}, stavke:[] }]), {3:6,4:1});
});

const period = { year: 2099, month: 7 };
const filters = { ...period, tipd: "0", komisija: "4" };

test("dashboard context and filters exclude page and cursor", () => {
  assert.deepEqual(historyFilters(new URLSearchParams("komisija=4&page=2&cursor=x"), period), filters);
  assert.deepEqual(historyFilters(new URLSearchParams("komisija=9&tipd=5"), period), { ...filters, komisija: "0" });
  assert.equal(historyFilters(new URLSearchParams("tipd=3"), period).tipd, "3");
});

test("group current page without merging repeated ID1 or losing chronological order", () => {
  const events = [4, 2, 1, 2].map((tipd, index) => ({ kljuc: { tipd, id1: "1", datizv: String(index) } }));
  assert.deepEqual(groupEvents(events).map(g=>g.events), [[events[2]], [events[1], events[3]], [events[0]]]);
  assert.deepEqual(groupEvents([]), []);
});

test("detail binds the complete key and preserves long string IDs", () => {
  const key = { datizv:"2099-07-01T00:00:01", id1:"1", tipd:3 };
  const change = { obuhvat:"stavka", idPiDd:"9007199254740993", idIstorije:"9999999999999999999" };
  assert.deepEqual(detailParams(filters, key, change), {
    ...filters, ...change, datizv:key.datizv, id1:"1", eventTipd:3,
  });
  assert.ok(!("idPiDd" in detailParams(filters, key, { ...change, obuhvat:"dogadjaj" })));
});

test("empty, NULL, whitespace and deferred CLOB remain distinct", () => {
  for (const vrednost of [null, "", " ", "Љ".repeat(4435)]) {
    assert.equal(displayValue({ vrednost }).vrednost, vrednost);
  }
  assert.equal(displayValue({ vrednost:"   " }).naziv, "Размаци (3)");
  assert.equal(displayValue({ ucitano:false, vrednost:null }), undefined);
});

test("cache boundary includes identity, generation, filters and cursor", () => {
  const scope = { identity:"1:2:3", identityGeneration:1 };
  const key = historyKey(scope, filters);
  assert.notDeepEqual(key, historyKey({ ...scope, identity:"1:2:4" }, filters));
  assert.notDeepEqual(key, historyKey({ ...scope, identityGeneration:2 }, filters));
  assert.notDeepEqual(key, historyKey(scope, { ...filters, cursor:"abc" }));
  assert.notDeepEqual(key, historyKey(scope, { ...filters, komisija:"0" }));
});
