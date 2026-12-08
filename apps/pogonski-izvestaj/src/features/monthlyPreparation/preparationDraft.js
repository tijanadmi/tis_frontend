import {
  canEditPreparationField,
  isPreparationCommission,
  isPreparationDecimalID,
  isPreparationEditValue,
  isPreparationEventKey,
  isPreparationLockToken,
  isPreparationPeriod,
  isPreparationPoint,
  isPreparationRawValue,
  maxPreparationSaveBytes,
  preparationUTF8Size,
} from "./preparationEditRules.js";

export class PreparationDraftError extends Error {
  constructor(code, target) {
    super(code);
    this.name = "PreparationDraftError";
    this.code = code;
    this.target = target;
  }
}

export function createPreparationDraft({ year, month, tipd, commission }) {
  if (!isPreparationPeriod(year, month) || !isPreparationPoint(tipd) || !isPreparationCommission(commission)) {
    throw new PreparationDraftError("invalid_request");
  }
  return { year, month, tipd, commission, changes: new Map() };
}

function readRawValue(event, item, commission, field) {
  if (!item) {
    if (field === "izborKomisije") return event.izboriKomisija?.[Number(commission) - 1];
    if (field === "tekst") return event.tekst;
    return event.opist4;
  }
  const corrections = item.korekcijePoKomisiji?.[commission];
  switch (field) {
    case "opis": return item.opis;
    case "napomena": return corrections?.napomena;
    case "vrstaDogadjaja": return corrections?.id_s_vrpd;
    case "trajanje": return corrections?.trajanje;
  }
}

export function setPreparationDraftValue(draft, { event, itemId = null, field, value }) {
  if (!isPreparationEventKey(event?.kljuc, draft) || (itemId !== null && !isPreparationDecimalID(itemId))) {
    throw new PreparationDraftError("invalid_request");
  }
  const { datizv, id_s_tipd, id1 } = event.kljuc;
  const key = { datizv, id_s_tipd, id1 };
  const target = { key, itemId, field };
  if (!canEditPreparationField(draft.commission, draft.tipd, itemId === null ? "event" : "item", field)) {
    throw new PreparationDraftError("field_forbidden", target);
  }
  const item = itemId === null ? null : event.stavke?.find(({ id_pi_dd }) => id_pi_dd === itemId);
  if (itemId !== null && !item) throw new PreparationDraftError("target_not_editable", target);

  const entryKey = JSON.stringify([datizv, id_s_tipd, id1, itemId, field]);
  const existing = draft.changes.get(entryKey);
  const original = existing ? existing.original : readRawValue(event, item, draft.commission, field);
  if (!isPreparationRawValue(original) || (value !== null && typeof value !== "string")) {
    throw new PreparationDraftError("invalid_field_value", target);
  }

  if (original === value && !existing) return draft;
  const changes = new Map(draft.changes);
  if (original === value) changes.delete(entryKey);
  else changes.set(entryKey, { ...target, original, value });
  return { ...draft, changes };
}

export function buildPreparationBatch(draft, lockToken) {
  if (!isPreparationLockToken(lockToken)) throw new PreparationDraftError("lock_invalid_or_expired");

  const groups = new Map();
  const itemOwners = new Map();
  for (const { key, itemId, field, original, value } of draft.changes.values()) {
    const target = { key, itemId, field };
    if (!isPreparationRawValue(original) || !isPreparationEditValue(field, value, draft.tipd)) {
      throw new PreparationDraftError("invalid_field_value", target);
    }
    const groupId = JSON.stringify([key.datizv, key.id_s_tipd, key.id1]);
    if (!groups.has(groupId)) {
      groups.set(groupId, { event: { kljuc: { ...key }, izmene: [], stavke: [] }, items: new Map() });
    }
    const group = groups.get(groupId);
    const change = { polje: field, original, novo: value };
    if (itemId === null) {
      group.event.izmene.push(change);
    } else {
      if (itemOwners.has(itemId) && itemOwners.get(itemId) !== groupId) {
        throw new PreparationDraftError("invalid_request", target);
      }
      itemOwners.set(itemId, groupId);
      if (!group.items.has(itemId)) {
        const item = { id_pi_dd: itemId, izmene: [] };
        group.items.set(itemId, item);
        group.event.stavke.push(item);
      }
      group.items.get(itemId).izmene.push(change);
    }
  }

  return {
    year: draft.year,
    month: draft.month,
    tipd: draft.tipd,
    lockToken,
    dogadjaji: Array.from(groups.values(), ({ event }) => event),
  };
}

export function serializePreparationBatch(draft, lockToken) {
  const body = JSON.stringify(buildPreparationBatch(draft, lockToken));
  if (preparationUTF8Size(body) > maxPreparationSaveBytes) {
    throw new PreparationDraftError("payload_too_large");
  }
  return body;
}

export function preparationGroupKey({ datizv, id_s_tipd, id1 }) {
  return JSON.stringify([datizv, id_s_tipd, id1]);
}

export function matchesPreparationDraft(draft, { year, month, tipd, commission }) {
  return Boolean(draft && draft.year === year && draft.month === month &&
    draft.tipd === tipd && draft.commission === commission);
}

export function projectPreparationDraft(events, draft, eventTypes = []) {
  if (!draft?.changes.size) return events;
  const groups = new Map();
  const labels = new Map(eventTypes.map(({ id, naziv }) => [id, naziv]));
  for (const change of draft.changes.values()) {
    const groupKey = preparationGroupKey(change.key);
    if (!groups.has(groupKey)) groups.set(groupKey, { fields: [], items: new Map() });
    const group = groups.get(groupKey);
    if (change.itemId === null) group.fields.push(change);
    else {
      if (!group.items.has(change.itemId)) group.items.set(change.itemId, []);
      group.items.get(change.itemId).push(change);
    }
  }

  return events.map((event) => {
    const group = groups.get(preparationGroupKey(event.kljuc));
    if (!group) return event;
    const projected = { ...event, hasDraftChanges: true, draftFields: group.fields.map(({ field }) => field) };
    for (const { field, value } of group.fields) {
      if (field === "izborKomisije") {
        projected.izboriKomisija = [...event.izboriKomisija];
        projected.izboriKomisija[Number(draft.commission) - 1] = value;
      } else if (field === "tekst") projected.tekst = value;
      else if (field === "opisT4") projected.opist4 = value;
    }
    if (group.items.size) projected.stavke = event.stavke.map((item) => {
      const changes = group.items.get(item.id_pi_dd);
      if (!changes) return item;
      const correction = { ...item.korekcijePoKomisiji?.[draft.commission] };
      const projectedItem = { ...item, draftFields: changes.map(({ field }) => field),
        korekcijePoKomisiji: { ...item.korekcijePoKomisiji, [draft.commission]: correction } };
      for (const { field, value } of changes) {
        if (field === "opis") projectedItem.opis = value;
        else if (field === "napomena") correction.napomena = value;
        else if (field === "trajanje") correction.trajanje = value;
        else if (field === "vrstaDogadjaja") {
          correction.id_s_vrpd = value;
          correction.nazvrpd = value === null ? null : (labels.get(value) ?? null);
        }
      }
      return projectedItem;
    });
    return projected;
  });
}

export function preparationDraftFingerprint(draft) {
  const entries = [...draft.changes].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  return JSON.stringify([draft.year, draft.month, draft.tipd, draft.commission,
    entries.map(([key, { original, value }]) => [key, original, value])]);
}

export function findPreparationDraftConflict(draft, conflict) {
  if (!conflict?.kljuc) return null;
  return [...draft.changes.values()].find(({ key, itemId, field }) =>
    preparationGroupKey(key) === preparationGroupKey(conflict.kljuc) &&
    itemId === (conflict.id_pi_dd ?? null) && field === conflict.polje) ?? null;
}

export function dropPreparationDraftChange(draft, change) {
  const changes = new Map(draft.changes);
  const { datizv, id_s_tipd, id1 } = change.key;
  changes.delete(JSON.stringify([datizv, id_s_tipd, id1, change.itemId, change.field]));
  return { ...draft, changes };
}

export function findPreparationDraftTarget(draft, change, events) {
  const event = events?.find(({ kljuc }) => preparationGroupKey(kljuc) === preparationGroupKey(change.key));
  const item = change.itemId === null ? null : event?.stavke.find(({ id_pi_dd }) => id_pi_dd === change.itemId);
  if (!event || (change.itemId !== null && !item) ||
      !canEditPreparationField(draft.commission, draft.tipd, item ? "item" : "event", change.field)) return null;
  const value = readRawValue(event, item, draft.commission, change.field);
  return isPreparationRawValue(value) ? { event, value } : null;
}

export function firstPreparationDraftConflict(draft, events) {
  return [...draft.changes.values()].find((entry) => {
    const target = findPreparationDraftTarget(draft, entry, events);
    return !target || target.value !== entry.original;
  }) ?? null;
}

export function rebasePreparationDraftChange(draft, change, events) {
  const target = findPreparationDraftTarget(draft, change, events);
  if (!target) throw new PreparationDraftError("target_not_editable", change.key);
  return setPreparationDraftValue(dropPreparationDraftChange(draft, change), {
    event: target.event, itemId: change.itemId, field: change.field, value: change.value,
  });
}

export function rebasePreparationDraft(draft, events) {
  return [...draft.changes.values()].reduce((next, change) =>
    rebasePreparationDraftChange(next, change, events), draft);
}

export function validatePreparationDraft(draft) {
  try {
    // The validated token length is fixed. The real token is only serialized at dispatch.
    serializePreparationBatch(draft, "00000000000000000000000000000000");
    return null;
  } catch (error) {
    if (!(error instanceof PreparationDraftError)) throw error;
    return error.code;
  }
}

export function preparationLeaveChoices({ dirty, canSave, saving }) {
  if (saving) return [];
  if (!dirty) return ["continue"];
  return [...(canSave ? ["save"] : []), "discard", "stay"];
}
