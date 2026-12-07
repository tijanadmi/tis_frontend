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
