import { ensureFreshAccess } from "@tis/api-client/apiFetch";
import { preparationAccess } from "./preparationAccess";

import { serializePreparationBatch } from "../features/monthlyPreparation/preparationDraft";
import { isPreparationLockToken, isPreparationPeriod, isPreparationPoint } from "../features/monthlyPreparation/preparationEditRules";
import { PreparationAPIError, readPreparationResponse, sendPreparationMutation } from "./preparationMutationTransport";

const API_URL = import.meta.env.VITE_BACKEND_URL;

function requireAccess(previous) {
  const access = preparationAccess.current();
  if (access.status !== "ready" || (previous && access !== previous)) {
    throw new PreparationAPIError(0, { code: "authentication_pending" });
  }
  return access;
}

const identityHeaders = ({ identity }) => ({ "X-PGI-Preparation-Identity": identity });

function requireBoundAccess(scope) {
  const access = requireAccess();
  if (scope && (scope.identity !== access.identity || scope.identityGeneration !== access.identityGeneration)) {
    throw new PreparationAPIError(0, { code: "authentication_pending" });
  }
  return access;
}

async function readAuthorized(path, signal, scope, { report = false } = {}) {
  const access = requireBoundAccess(scope);
  const lifecycle = preparationAccess.readSignal();
  const requestSignal = signal ? AbortSignal.any([lifecycle, signal]) : lifecycle;
  try {
    const response = await fetch(`${API_URL}${path}`, {
      headers: identityHeaders(access), signal: requestSignal, credentials: "include", cache: "no-store", redirect: "error",
    });
    requireAccess(access);
    const result = await readPreparationResponse(response);
    if (!await preparationAccess.verifyIdentity(access, requestSignal)) {
      throw new PreparationAPIError(0, { code: "authentication_pending" });
    }
    requireAccess(access);
    return result;
  } catch (error) {
    if (error?.code === "preparation_identity_mismatch") preparationAccess.rejectMismatch(access);
    else if (!requestSignal.aborted && preparationAccess.current() === access) {
      // A server error must leave the read-only report in its error state.
      // Restarting the access boundary here would cancel and reissue the query.
      if (report && ![401, 403].includes(error?.status)) {
        await preparationAccess.verifyIdentity(access, requestSignal);
      } else {
        preparationAccess.report(error?.status ?? 0, access.identityGeneration);
      }
    }
    throw error;
  }
}

export function getMonthlyHistory(params, signal, scope) {
  const path = params.idIstorije ? "/vrednosti" : "";
  return readAuthorized(`/mesecni/istorija${path}?${new URLSearchParams(params)}`, signal, scope, { report: true });
}

export function getMonthlyPreparation({ year, month, tipd }, signal, scope) {
  const query = new URLSearchParams({ year, month, tipd });
  return readAuthorized(`/mesecni/priprema?${query}`, signal, scope);
}

export function getPreparationHistory(key, itemId, options, signal, scope) {
  const query = new URLSearchParams({
    datizv: key.datizv, tipd: key.id_s_tipd, id1: key.id1,
    obuhvat: itemId == null ? "dogadjaj" : "stavka",
  });
  if (itemId != null) query.set("idPiDd", itemId);
  if (options.cursor) query.set("cursor", options.cursor);
  if (options.historyId) query.set("idIstorije", options.historyId);
  const path = options.historyId ? "/istorija/vrednosti" : "/istorija";
  return readAuthorized(`/mesecni/priprema${path}?${query}`, signal, scope);
}

const lockPath = "/mesecni/priprema/lock";
const savePath = "/mesecni/priprema/izmene";

async function sendAuthenticatedMutation(options, scope) {
  const access = requireBoundAccess(scope);
  const lifecycle = preparationAccess.editSignal();
  const signal = options.signal ? AbortSignal.any([lifecycle, options.signal]) : lifecycle;
  options = { ...options, signal, headers: identityHeaders(access) };
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(15_000)]);
  const fresh = !deadline.aborted && await Promise.race([
    ensureFreshAccess(),
    new Promise(resolve => deadline.addEventListener("abort", () => resolve(false), { once: true })),
  ]);
  if (!fresh || signal.aborted) {
    if (!signal.aborted) preparationAccess.pause(access);
    throw new PreparationAPIError(0, { code: "authentication_pending" });
  }
  if (!await preparationAccess.verifyIdentity(access, options.signal)) {
    throw new PreparationAPIError(0, { code: "authentication_pending" });
  }
  requireAccess(access);
  try {
    return await sendPreparationMutation(options);
  } catch (error) {
    // Business refusals and unknown commit outcomes remain with their existing recovery flows.
    if (error?.code === "preparation_identity_mismatch") preparationAccess.rejectMismatch(access);
    else if (error?.status === 401 || error?.code === "preparation_forbidden" || error?.code === "ambiguous_profile") {
      preparationAccess.report(error.status === 401 ? 401 : 403, access.identityGeneration);
    }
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

export function getPreparationLock(period, signal, scope) {
  const query = new URLSearchParams(lockPeriod(period));
  return readAuthorized(`${lockPath}?${query}`, signal, scope);
}

export async function getPreparationEditor(scope) {
  const access = requireBoundAccess(scope);
  if (!await preparationAccess.verifyIdentity(access)) {
    throw new PreparationAPIError(0, { code: "authentication_pending" });
  }
  const user = requireAccess(access).account;
  if (!Number.isSafeInteger(user?.user_id) || user.user_id <= 0) {
    throw new PreparationAPIError(0, { code: "authentication_pending" });
  }
  return user.user_id;
}

export function acquirePreparationLock(period, signal, scope) {
  return sendAuthenticatedMutation({ url: `${API_URL}${lockPath}`, method: "POST",
    body: JSON.stringify(lockPeriod(period)), signal, kind: "acquire" }, scope);
}

export function heartbeatPreparationLock(period, lockToken, signal, scope) {
  return sendAuthenticatedMutation({ url: `${API_URL}${lockPath}/heartbeat`, method: "PUT",
    body: lockBody(period, lockToken), signal, kind: "heartbeat" }, scope);
}

export function releasePreparationLock(period, lockToken, signal, scope) {
  return sendAuthenticatedMutation({ url: `${API_URL}${lockPath}/release`, method: "POST",
    body: lockBody(period, lockToken), signal, kind: "release" }, scope);
}

export function savePreparationChanges(draft, lockToken, signal, scope) {
  return sendAuthenticatedMutation({ url: `${API_URL}${savePath}`, method: "POST",
    body: serializePreparationBatch(draft, lockToken), signal, kind: "save" }, scope);
}

export function getPreparationEventTypes(tipd, signal, scope) {
  if (!isPreparationPoint(tipd) || tipd === 4) {
    throw new PreparationAPIError(0, { code: "invalid_request" });
  }
  const query = new URLSearchParams({ tipd });
  return readAuthorized(`/mesecni/priprema/vrste-dogadjaja?${query}`, signal, scope);
}
