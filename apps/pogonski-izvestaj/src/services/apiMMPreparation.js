import { apiFetch, ensureFreshAccess, refreshAccess } from "@tis/api-client/apiFetch";

import { serializePreparationBatch } from "../features/monthlyPreparation/preparationDraft";
import { isPreparationLockToken, isPreparationPeriod, isPreparationPoint } from "../features/monthlyPreparation/preparationEditRules";
import { PreparationAPIError, readPreparationResponse, sendPreparationMutation } from "./preparationMutationTransport";

const API_URL = import.meta.env.VITE_BACKEND_URL;

async function readPreparation(path, signal, fresh) {
  const response = await apiFetch(`${API_URL}${path}`, { signal, ...(fresh && { cache: "no-store" }) });
  if (!response.ok) {
    const messages = {
      401: "Пријавите се поново да бисте приступили припреми.",
      403: "Немате право приступа припреми месечног извештаја.",
      409: "Пронађено је више профила за месечну припрему.",
      503: "Сервис је привремено недоступан.",
    };
    const error = new Error(messages[response.status] ?? "Подаци нису могли да се учитају.");
    error.status = response.status;
    throw error;
  }
  return response.json();
}

export function getPreparationCommissions(signal) {
  return readPreparation("/mesecni/priprema/komisije", signal);
}

export function getMonthlyPreparation({ year, month, tipd }, signal, { fresh = false } = {}) {
  const query = new URLSearchParams({ year, month, tipd });
  return readPreparation(`/mesecni/priprema?${query}`, signal, fresh);
}

const lockPath = "/mesecni/priprema/lock";
const savePath = "/mesecni/priprema/izmene";

async function readEditingPreparation(path, signal) {
  const response = await apiFetch(`${API_URL}${path}`, { signal, cache: "no-store" });
  return readPreparationResponse(response);
}

async function sendAuthenticatedMutation(options) {
  if (options.signal?.aborted || !await ensureFreshAccess() || options.signal?.aborted) {
    throw new PreparationAPIError(0, { code: "authentication_pending" });
  }
  try {
    return await sendPreparationMutation(options);
  } catch (error) {
    if (error.status === 401) void refreshAccess();
    throw error;
  }
}

function lockPeriod({ year, month }) {
  if (!isPreparationPeriod(year, month)) {
    throw new PreparationAPIError(0, { code: "invalid_request" });
  }
  return { year, month };
}

function lockBody(period, lockToken) {
  if (!isPreparationLockToken(lockToken)) {
    throw new PreparationAPIError(0, { code: "lock_invalid_or_expired" });
  }
  return JSON.stringify({ ...lockPeriod(period), lockToken });
}

export function getPreparationLock(period, signal) {
  const query = new URLSearchParams(lockPeriod(period));
  return readEditingPreparation(`${lockPath}?${query}`, signal);
}

export async function getPreparationEditor() {
  const user = await readEditingPreparation("/users/get_user_by_token");
  if (!Number.isSafeInteger(user?.user_id) || user.user_id <= 0) {
    throw new PreparationAPIError(0, { code: "authentication_pending" });
  }
  return user.user_id;
}

export function acquirePreparationLock(period, signal) {
  return sendAuthenticatedMutation({ url: `${API_URL}${lockPath}`, method: "POST",
    body: JSON.stringify(lockPeriod(period)), signal, kind: "acquire" });
}

export function heartbeatPreparationLock(period, lockToken, signal) {
  return sendAuthenticatedMutation({ url: `${API_URL}${lockPath}/heartbeat`, method: "PUT",
    body: lockBody(period, lockToken), signal, kind: "heartbeat" });
}

export function releasePreparationLock(period, lockToken, signal) {
  return sendAuthenticatedMutation({ url: `${API_URL}${lockPath}/release`, method: "POST",
    body: lockBody(period, lockToken), signal, kind: "release" });
}

export function savePreparationChanges(draft, lockToken, signal) {
  return sendAuthenticatedMutation({ url: `${API_URL}${savePath}`, method: "POST",
    body: serializePreparationBatch(draft, lockToken), signal, kind: "save" });
}

export function getPreparationEventTypes(tipd, signal) {
  if (!isPreparationPoint(tipd) || tipd === 4) {
    throw new PreparationAPIError(0, { code: "invalid_request" });
  }
  const query = new URLSearchParams({ tipd });
  return readEditingPreparation(`/mesecni/priprema/vrste-dogadjaja?${query}`, signal);
}
