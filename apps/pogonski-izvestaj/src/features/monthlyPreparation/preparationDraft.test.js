import assert from "node:assert/strict";
import test from "node:test";
import {
  canEditPreparationField,
  isPreparationDecimalID,
  isPreparationEditValue,
  isPreparationEventKey,
  isPreparationPeriod,
  maxPreparationSaveBytes,
  preparationUTF8Size,
} from "./preparationEditRules.js";
import {
  buildPreparationBatch,
  createPreparationDraft,
  dropPreparationDraftChange,
  findPreparationDraftConflict,
  firstPreparationDraftConflict,
  preparationDraftFingerprint,
  preparationLeaveChoices,
  rebasePreparationDraft,
  rebasePreparationDraftChange,
  matchesPreparationDraft,
  projectPreparationDraft,
  serializePreparationBatch,
  setPreparationDraftValue,
} from "./preparationDraft.js";

import { preparationItemValues } from "./preparationDisplay.js";

test("duration corrections use the limits for each report point", () => {
  const cases = [
    [1, ["00:00", "01:30", "23:59", "24:00", null], ["1:30", "024:00", "00001:30", "01:3", "24:01", "25:59", "10:60"]],
    [2, ["24:01", "29:57", "99:59", "120:15", "99999:59", null], ["10:60", "100000:00"]],
    [3, ["00:23", "35:12", "99999:23", null], ["00:24", "123456:12"]],
  ];
  for (const [point, valid, invalid] of cases) {
    for (const value of valid) assert.equal(isPreparationEditValue("trajanje", value, point), true, `T${point}: ${value}`);
    for (const value of invalid) assert.equal(isPreparationEditValue("trajanje", value, point), false, `T${point}: ${value}`);
  }
});

test("reacquire compares only raw originals and treats a missing physical target as a conflict", () => {
  const draft = setPreparationDraftValue(createPreparationDraft({
    year: 2020, month: 2, tipd: 1, commission: "2",
  }), { event, itemId, field: "vrstaDogadjaja", value: "51" });
  assert.equal(firstPreparationDraftConflict(draft, [event]), null);
  assert.equal(firstPreparationDraftConflict(draft, [{ ...event, stavke: [] }]).itemId, itemId);
  const item = event.stavke[0];
  const refreshed = { ...event, stavke: [{ ...item, korekcijePoKomisiji: {
    ...item.korekcijePoKomisiji, "2": { ...item.korekcijePoKomisiji["2"], id_s_vrpd: "47" },
  } }] };
  assert.equal(firstPreparationDraftConflict(draft, [refreshed]).original, null);
});

const token = "0123456789ABCDEF0123456789ABCDEF";
const key = { datizv: "2020-02-29T12:34:56", id_s_tipd: 1, id1: "9999999999999999998" };
const itemId = "9999999999999999999";
const event = {
  kljuc: key,
  izboriKomisija: [null, " ", "0", "1", null, null, null, null],
  tekst: "",
  opist4: null,
  stavke: [{
    id_pi_dd: itemId,
    opis: "изворни опис",
    original: { id_s_vrpd: "47", trajanje: "01:00" },
    korekcijePoKomisiji: {
      "2": { id_s_vrpd: null, napomena: null },
      "3": { id_s_vrpd: null, trajanje: null, napomena: null },
    },
  }],
};
const draft = (commission = "2", tipd = 1) => createPreparationDraft({ year: 2020, month: 2, tipd, commission });

test("field permissions match the matrix for all eight commissions and four points", () => {
  const fields = ["izborKomisije", "tekst", "opisT4", "opis", "napomena", "vrstaDogadjaja", "trajanje"];
  for (const commission of ["1", "2", "3", "4", "5", "6", "7", "8"]) {
    for (const tipd of [1, 2, 3, 4]) {
      const groupFields = commission === "2" ? ["izborKomisije", "tekst", ...(tipd === 4 ? ["opisT4"] : [])] : ["izborKomisije"];
      const itemFields = tipd === 4 ? [] : commission === "2" ? ["opis", "napomena", "vrstaDogadjaja"] :
        ["3", "4"].includes(commission) ? ["napomena", "vrstaDogadjaja", "trajanje"] : [];
      assert.deepEqual(fields.filter((field) => canEditPreparationField(commission, tipd, "event", field)), groupFields);
      assert.deepEqual(fields.filter((field) => canEditPreparationField(commission, tipd, "item", field)), itemFields);
    }
  }
  assert.equal(canEditPreparationField("9", 1, "event", "izborKomisije"), false);
});

test("validation preserves exact dates, decimal IDs, UTF-8 byte and duration limits", () => {
  assert.equal(isPreparationEventKey(key, draft()), true);
  for (const datizv of ["2020-02-30T12:34:56", "2020-02-29T12:34:56Z", "2020-03-01T12:34:56",
    "2020-02-29T12:34:60", "2020-02-29T12:34", "2020-02-29T12:34:56\n"]) {
    assert.equal(isPreparationEventKey({ ...key, datizv }, draft()), false);
  }
  assert.equal(isPreparationPeriod(9999, 12), false);
  for (const id of ["-0", "+1", "01", "1\n", "1e2", "99999999999999999999", 47]) {
    assert.equal(isPreparationDecimalID(id), false);
  }
  assert.equal(isPreparationDecimalID(itemId), true);
  assert.equal(isPreparationEditValue("vrstaDogadjaja", "9".repeat(38), 1), true);
  assert.equal(isPreparationEditValue("vrstaDogadjaja", "9".repeat(39), 1), false);
  assert.equal(isPreparationEditValue("trajanje", "1085:23", 3), true);
  assert.equal(isPreparationEditValue("trajanje", "1085:24", 3), false);
  assert.equal(isPreparationEditValue("trajanje", "1085:59", 2), true);
  assert.equal(isPreparationEditValue("trajanje", "1085:60", 2), false);
  assert.equal(isPreparationEditValue("trajanje", "1:00\n", 1), false);
  assert.equal(isPreparationEditValue("trajanje", "123456:00", 1), false);
  assert.equal(isPreparationEditValue("napomena", "Ћ".repeat(1500), 1), true);
  assert.equal(isPreparationEditValue("napomena", "Ћ".repeat(1501), 1), false);
  assert.equal(isPreparationEditValue("opisT4", "Ћ".repeat(127) + "A", 4), true);
  assert.equal(isPreparationEditValue("opisT4", "Ћ".repeat(128), 4), false);
  assert.equal(isPreparationEditValue("tekst", " \t\u0085", 1), false);
  assert.equal(isPreparationEditValue("tekst", null, 1), false);
  assert.equal(isPreparationEditValue("tekst", " 🌿 ", 1), true);
  assert.equal(isPreparationEditValue("opis", "\uD800", 1), false);
  assert.equal(isPreparationEditValue("opis", "\uDC00", 1), false);
  assert.equal(isPreparationEditValue("izborKomisije", " ", 1), false);
  assert.equal(isPreparationEditValue("izborKomisije", 1, 1), false);
});

test("draft keeps first raw values across reads and emits exact grouped JSON", () => {
  const empty = draft();
  const choice = setPreparationDraftValue(empty, { event, field: "izborKomisije", value: "1" });
  const refreshed = { ...event, izboriKomisija: [null, "1"], tekst: "други податак" };
  const changedChoice = setPreparationDraftValue(choice, { event: refreshed, field: "izborKomisije", value: "0" });
  const text = setPreparationDraftValue(changedChoice, { event, field: "tekst", value: "  Ћирилица 🌿  " });
  const withItem = setPreparationDraftValue(text, { event, itemId, field: "vrstaDogadjaja", value: "10" });
  assert.equal(empty.changes.size, 0);
  assert.deepEqual(JSON.parse(serializePreparationBatch(withItem, token)), {
    year: 2020, month: 2, tipd: 1, lockToken: token,
    dogadjaji: [{
      kljuc: key,
      izmene: [
        { polje: "izborKomisije", original: " ", novo: "0" },
        { polje: "tekst", original: "", novo: "  Ћирилица 🌿  " },
      ],
      stavke: [{ id_pi_dd: itemId, izmene: [{ polje: "vrstaDogadjaja", original: null, novo: "10" }] }],
    }],
  });
  const restored = setPreparationDraftValue(changedChoice, { event: refreshed, field: "izborKomisije", value: " " });
  assert.deepEqual(buildPreparationBatch(restored, token).dogadjaji, []);
  const vn = setPreparationDraftValue(draft("3"), { event, field: "izborKomisije", value: null });
  assert.deepEqual(buildPreparationBatch(vn, token).dogadjaji[0].izmene, [
    { polje: "izborKomisije", original: "0", novo: null },
  ]);
  const opis = setPreparationDraftValue(empty, { event, itemId, field: "opis", value: null });
  assert.deepEqual(buildPreparationBatch(opis, token).dogadjaji[0].izmene, []);
});

test("rejects missing raw values, wrong physical items and unauthorized or cross-point fields", () => {
  const missing = { ...event, tekst: undefined };
  assert.throws(() => setPreparationDraftValue(draft(), { event: missing, field: "tekst", value: "x" }), { code: "invalid_field_value" });
  assert.throws(() => setPreparationDraftValue(draft("1"), { event, field: "tekst", value: "x" }), { code: "field_forbidden" });
  assert.throws(() => setPreparationDraftValue(draft("2", 4), { event, field: "tekst", value: "x" }), { code: "invalid_request" });
  assert.throws(() => setPreparationDraftValue(draft(), { event, itemId: "42", field: "opis", value: "x" }), { code: "target_not_editable" });
  const invalid = setPreparationDraftValue(draft(), { event, field: "tekst", value: "\uD800" });
  assert.throws(() => serializePreparationBatch(invalid, token), { code: "invalid_field_value" });
  assert.throws(() => buildPreparationBatch(draft(), token + "\n"), { code: "lock_invalid_or_expired" });
});

test("20 MiB limit applies to final encoded JSON, including JSON escape bytes", () => {
  const changeText = (value) => setPreparationDraftValue(draft(), { event, field: "tekst", value });
  const overhead = preparationUTF8Size(serializePreparationBatch(changeText("x"), token)) - 1;
  const edge = '"'.repeat(10) + "x".repeat(maxPreparationSaveBytes - overhead - 20);
  assert.equal(preparationUTF8Size(serializePreparationBatch(changeText(edge), token)), maxPreparationSaveBytes);
  assert.throws(() => serializePreparationBatch(changeText(edge + "x"), token), { code: "payload_too_large" });
});

test("existing corrections can be reset and T4 stays at event scope", () => {
  const item = event.stavke[0];
  const withCorrection = {
    ...event,
    stavke: [{ ...item, korekcijePoKomisiji: { "3": { trajanje: "04:25" } } }],
  };
  const reset = setPreparationDraftValue(draft("3"), { event: withCorrection, itemId, field: "trajanje", value: null });
  assert.deepEqual(buildPreparationBatch(reset, token).dogadjaji[0].stavke[0].izmene, [
    { polje: "trajanje", original: "04:25", novo: null },
  ]);
  const t4 = { ...event, kljuc: { ...key, id_s_tipd: 4 }, stavke: [] };
  const edited = setPreparationDraftValue(draft("2", 4), { event: t4, field: "opisT4", value: "T4" });
  assert.deepEqual(buildPreparationBatch(edited, token).dogadjaji[0], {
    kljuc: t4.kljuc, izmene: [{ polje: "opisT4", original: null, novo: "T4" }], stavke: [],
  });
  assert.throws(() => setPreparationDraftValue(draft("2", 4), { event: t4, itemId, field: "opis", value: "x" }),
    { code: "field_forbidden" });
});

test("draft projects group choice and CLOB separately from physical items", () => {
  const selected = setPreparationDraftValue(draft(), { event, field: "izborKomisije", value: null });
  const written = setPreparationDraftValue(selected, { event, field: "tekst", value: "Текст" });
  const edited = setPreparationDraftValue(written, { event, itemId, field: "opis", value: "Опис" });
  const [view] = projectPreparationDraft([event], edited);

  assert.deepEqual(view.izboriKomisija, [null, null, "0", "1", null, null, null, null]);
  assert.deepEqual(view.draftFields, ["izborKomisije", "tekst"]);
  assert.equal(view.tekst, "Текст");
  assert.equal(view.stavke[0].opis, "Опис");
  assert.equal(event.izboriKomisija[1], " ");
  assert.equal(event.tekst, "");
  assert.equal(event.stavke[0].opis, "изворни опис");
  assert.deepEqual(buildPreparationBatch(edited, token).dogadjaji[0].izmene, [
    { polje: "izborKomisije", original: " ", novo: null },
    { polje: "tekst", original: "", novo: "Текст" },
  ]);
});

test("effective type derives from local correction, or falls back to the untouched original", () => {
  const changed = setPreparationDraftValue(draft(), { event, itemId, field: "vrstaDogadjaja", value: "10" });
  const [view] = projectPreparationDraft([event], changed, [{ id: "10", naziv: "Трајни квар" }]);
  assert.equal(preparationItemValues(view.stavke[0], 1, "2").eventType, "Трајни квар");
  assert.equal(view.stavke[0].original, event.stavke[0].original);
  const refreshed = {
    ...event,
    stavke: [{ ...event.stavke[0], original: { nazvrpd: "Испад" },
      korekcijePoKomisiji: { "2": { id_s_vrpd: "11", nazvrpd: "Затечена корекција" } } }],
  };
  const editedAgain = setPreparationDraftValue(changed, { event: refreshed, itemId, field: "vrstaDogadjaja", value: "12" });
  assert.equal(buildPreparationBatch(editedAgain, token).dogadjaji[0].stavke[0].izmene[0].original, null);
  const reset = setPreparationDraftValue(draft(), { event: refreshed, itemId, field: "vrstaDogadjaja", value: null });
  const [resetView] = projectPreparationDraft([refreshed], reset);
  assert.equal(preparationItemValues(resetView.stavke[0], 1, "2").eventType, "Испад");
  assert.equal(resetView.stavke[0].korekcijePoKomisiji["2"].nazvrpd, null);
  assert.equal(buildPreparationBatch(reset, token).dogadjaji[0].stavke[0].izmene[0].original, "11");
});

test("draft projection keeps T4 group-only and context comparison rejects other periods, points or commissions", () => {
  const t4 = { ...event, kljuc: { ...key, id_s_tipd: 4 }, stavke: [] };
  const edited = setPreparationDraftValue(draft("2", 4), { event: t4, field: "opisT4", value: "Опис Т4" });
  const [view] = projectPreparationDraft([t4], edited);
  assert.equal(view.opist4, "Опис Т4");
  assert.deepEqual(view.stavke, []);
  assert.equal(t4.opist4, null);
  const context = { year: 2020, month: 2, tipd: 4, commission: "2" };
  assert.equal(matchesPreparationDraft(edited, context), true);
  for (const override of [{ month: 3 }, { year: 2021 }, { tipd: 3 }, { commission: "3" }]) {
    assert.equal(matchesPreparationDraft(edited, { ...context, ...override }), false);
  }
});

test("conflict rebase changes only the explicitly resolved original and rejects missing targets", () => {
  const initial = setPreparationDraftValue(draft(), { event, field: "tekst", value: "Локални текст" });
  const submitted = setPreparationDraftValue(initial, { event, itemId, field: "opis", value: "Локални опис" });
  const conflict = findPreparationDraftConflict(submitted, { kljuc: key, id_pi_dd: itemId, polje: "opis" });
  const current = { ...event, tekst: "Текст у бази", stavke: [{ ...event.stavke[0], opis: "Опис у бази" }] };
  const resolved = rebasePreparationDraftChange(submitted, conflict, [current]);
  assert.equal([...submitted.changes.values()][1].original, "изворни опис");
  assert.equal([...resolved.changes.values()][0].original, "");
  assert.equal([...resolved.changes.values()][1].original, "Опис у бази");
  assert.equal(dropPreparationDraftChange(submitted, conflict).changes.size, 1);
  assert.throws(() => rebasePreparationDraftChange(submitted, conflict, []), { code: "target_not_editable" });
});

test("unknown batch fingerprint ignores entry order and rebase removes already-matching fields only by explicit action", () => {
  const initial = setPreparationDraftValue(draft(), { event, field: "tekst", value: "Текст" });
  const submitted = setPreparationDraftValue(initial, { event, itemId, field: "opis", value: "Опис" });
  const reverse = { ...submitted, changes: new Map([...submitted.changes].reverse()) };
  assert.equal(preparationDraftFingerprint(submitted), preparationDraftFingerprint(reverse));
  assert.equal(preparationDraftFingerprint(submitted), preparationDraftFingerprint(rebasePreparationDraft(submitted, [event])));
  const rebased = rebasePreparationDraft(submitted, [{ ...event, tekst: "Текст" }]);
  assert.equal(rebased.changes.size, 1);
  assert.equal(submitted.changes.size, 2);
  assert.notEqual(preparationDraftFingerprint(submitted), preparationDraftFingerprint(rebased));
});

test("local continuation choices expose save only for a ready draft and block actions during SAVE", () => {
  assert.deepEqual(preparationLeaveChoices({ dirty: false, canSave: false, saving: false }), ["continue"]);
  assert.deepEqual(preparationLeaveChoices({ dirty: true, canSave: false, saving: false }), ["discard", "stay"]);
  assert.deepEqual(preparationLeaveChoices({ dirty: true, canSave: true, saving: false }), ["save", "discard", "stay"]);
  assert.deepEqual(preparationLeaveChoices({ dirty: true, canSave: true, saving: true }), []);
});
