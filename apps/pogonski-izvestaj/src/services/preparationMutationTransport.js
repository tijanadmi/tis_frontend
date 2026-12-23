import { isPreparationDecimalID, isPreparationEventKey, isPreparationLockToken } from "../features/monthlyPreparation/preparationEditRules.js";

const messages = {
  authentication_pending: "Провера пријаве није потврђена. Покушајте поново.",
  invalid_request: "Захтев није исправан.",
  unauthenticated: "Пријавите се поново.",
  preparation_forbidden: "Немате право приступа припреми.",
  field_forbidden: "Немате право измене овог поља.",
  ambiguous_profile: "Пронађено је више профила за месечну припрему.",
  lock_profile_changed: "Профил за месечну припрему је промењен.",
  lock_occupied: "Период је већ закључан.",
  lock_invalid_or_expired: "Закључавање више није важеће.",
  preparation_identity_mismatch: "Идентитет захтева се не подудара са потврђеном пријавом.",
  lock_busy: "Подаци су тренутно заузети.",
  invalid_field_value: "Вредност поља није исправна.",
  target_not_editable: "Догађај или ставка више нису доступни за измену.",
  history_not_found: "Изабрани догађај, ставка или запис историје више нису доступни.",
  original_value_conflict: "Подаци су у међувремену измењени.",
  payload_too_large: "Захтев прелази 20 MiB.",
  service_unavailable: "Сервис је привремено недоступан.",
  internal_error: "Захтев није могао да се обради.",
  lock_commit_failed: "Исход промене закључавања није потврђен.",
  save_commit_failed: "Исход чувања није потврђен.",
  invalid_response: "Одговор сервиса није могао да се потврди.",
  network_error: "Веза са сервисом је прекинута.",
};

function isOperationID(value) {
  return typeof value === "string" && value.length === 36 &&
    /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}

function safeConflicts(conflicts) {
  const conflict = Array.isArray(conflicts) ? conflicts[0] : null;
  const key = conflict?.kljuc;
  if (typeof key?.datizv !== "string" || !Number.isInteger(key.id_s_tipd) ||
    key.id_s_tipd < 1 || key.id_s_tipd > 4 ||
    !isPreparationEventKey(key, {
      year: Number(key.datizv.slice(0, 4)),
      month: Number(key.datizv.slice(5, 7)),
      tipd: key.id_s_tipd,
    }) ||
    !["izborKomisije", "tekst", "opisT4", "opis", "napomena", "vrstaDogadjaja", "trajanje"].includes(conflict.polje)) {
    return [];
  }
  const itemId = conflict.id_pi_dd;
  if (itemId != null && !isPreparationDecimalID(itemId)) return [];
  return [{
    kljuc: { datizv: key.datizv, id_s_tipd: key.id_s_tipd, id1: key.id1 },
    ...(itemId != null && { id_pi_dd: itemId }),
    polje: conflict.polje,
  }];
}

export class PreparationAPIError extends Error {
  constructor(status, payload, outcomeUnknown = false) {
    const fallback = { 400: "invalid_request", 401: "unauthenticated", 403: "preparation_forbidden",
      413: "payload_too_large", 503: "service_unavailable" };
    const knownCode = typeof payload?.code === "string" && Object.hasOwn(messages, payload.code);
    const code = knownCode ? payload.code : (fallback[status] ?? "internal_error");
    super(messages[code]);
    this.name = "PreparationAPIError";
    this.status = status;
    this.code = code;
    this.conflicts = code === "original_value_conflict" ? safeConflicts(payload.konflikti) : [];
    this.outcomeUnknown = outcomeUnknown || code === "save_commit_failed" || code === "lock_commit_failed";
    this.operationId = code === "save_commit_failed" && isOperationID(payload.idOperacije)
      ? payload.idOperacije : null;
  }
}

async function responseError(response, kind) {
  let payload;
  try {
    payload = await response.json();
  } catch {
    // An interrupted SAVE response may have headers without its outcome code.
    if (kind === "save" || (kind && response.status === 401)) {
      return new PreparationAPIError(response.status, { code: "invalid_response" }, true);
    }
  }
  const serverOutcomeUnknown = Boolean(kind) && response.status >= 500 &&
    !(response.status === 503 && payload?.code === "service_unavailable");
  const saveTimedOut = kind === "save" && response.status === 408;
  return new PreparationAPIError(response.status, payload, serverOutcomeUnknown || saveTimedOut ||
    (Boolean(kind) && response.status === 401 && payload?.code !== "unauthenticated"));
}

export async function readPreparationResponse(response) {
  if (!response.ok) throw await responseError(response);
  try {
    return await response.json();
  } catch {
    throw new PreparationAPIError(response.status, { code: "invalid_response" });
  }
}

function validMutationResponse(payload, kind) {
  if (kind === "save") {
    const counts = ["izmenjenoDogadjaja", "izmenjenoStavki", "izmenjenoPolja"];
    if (!payload || counts.some((field) => !Number.isSafeInteger(payload[field]) || payload[field] < 0)) return false;
    return payload.idOperacije === null ? counts.every((field) => payload[field] === 0)
      : isOperationID(payload.idOperacije) && payload.izmenjenoPolja > 0 &&
        payload.izmenjenoDogadjaja + payload.izmenjenoStavki > 0;
  }
  return payload?.locked === true && (kind !== "acquire" || isPreparationLockToken(payload.lockToken));
}

export async function sendPreparationMutation({ url, method, body, signal, kind, headers, fetcher = globalThis.fetch }) {
  const expectedStatus = { acquire: 201, heartbeat: 200, release: 204, save: 200 }[kind];
  let response;
  try {
    // Never route these commands through the shared refresh-and-replay client.
    response = await fetcher(url, { method, body, signal, credentials: "include", redirect: "error",
      headers: { "Content-Type": "application/json", ...headers } });
  } catch {
    throw new PreparationAPIError(0, { code: "network_error" }, true);
  }
  if (!response.ok) throw await responseError(response, kind);
  if (response.status !== expectedStatus) {
    throw new PreparationAPIError(response.status, { code: "invalid_response" }, true);
  }
  if (expectedStatus === 204) return;

  let result;
  try {
    result = await response.json();
  } catch {
    throw new PreparationAPIError(response.status, { code: "invalid_response" }, true);
  }
  if (!validMutationResponse(result, kind)) {
    throw new PreparationAPIError(response.status, { code: "invalid_response" }, true);
  }
  return result;
}
