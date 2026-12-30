import test from "node:test";
import assert from "node:assert/strict";
import { historyFilters, groupEvents, detailParams, displayValue, historyKey, itemLabel, itemDescription } from "./report.js";

test("ID2 stays a nullable string independent of the physical key and position", () => {
  assert.equal(itemLabel({ id2:null, idPiDd:"999" }), "Ставка");
  assert.equal(itemLabel({}), "Ставка");
  assert.equal(itemLabel({ id2:"0" }), "Ставка 0");
  assert.equal(itemLabel({ id2:"9007199254740993123" }), "Ставка 9007199254740993123");
  assert.equal(itemDescription({ objekat:"DV", pocetak:"08:00", kraj:"09:00" }), "DV · 08:00 – 09:00");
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
