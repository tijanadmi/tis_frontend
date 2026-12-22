import { useQuery } from "@tanstack/react-query";
import {
  getMonthlyPreparation,
  getPreparationEventTypes,
  getPreparationLock,
} from "../../services/apiMMPreparation";
import { preparationAccess } from "../../services/preparationAccess";
import { isPreparationPeriod, isPreparationPoint } from "./preparationEditRules";

const namespace = ["pgi", "mesecni", "priprema"];
function identityScope({ identity, identityGeneration }) {
  return [...namespace, identity, identityGeneration];
}
export const preparationQueryKeys = {
  data: (year, month, tipd, access = preparationAccess.current()) => [...identityScope(access), "podaci", year, month, tipd],
  lock: (year, month, access = preparationAccess.current()) => [...identityScope(access), "lock", year, month],
  eventTypes: (tipd, access = preparationAccess.current()) => [...identityScope(access), "vrste-dogadjaja", tipd],
};

const options = {
  staleTime: 60_000,
  retry: (failureCount, error) => failureCount < 1 && !(error.status >= 400 && error.status < 500),
};

export function useMonthlyPreparation({ year, month, tipd }, enabled) {
  const access = preparationAccess.current();
  return useQuery({
    ...options,
    queryKey: preparationQueryKeys.data(year, month, tipd, access),
    queryFn: ({ signal }) => getMonthlyPreparation({ year, month, tipd }, signal, access),
    enabled,
  });
}

export function usePreparationLockStatus({ year, month }, enabled) {
  const access = preparationAccess.current();
  return useQuery({
    ...options,
    staleTime: 0,
    queryKey: preparationQueryKeys.lock(year, month, access),
    queryFn: ({ signal }) => getPreparationLock({ year, month }, signal, access),
    enabled: Boolean(enabled) && isPreparationPeriod(year, month),
  });
}

export function usePreparationEventTypes(tipd, enabled) {
  const access = preparationAccess.current();
  return useQuery({
    ...options,
    queryKey: preparationQueryKeys.eventTypes(tipd, access),
    queryFn: ({ signal }) => getPreparationEventTypes(tipd, signal, access),
    enabled: Boolean(enabled) && isPreparationPoint(tipd) && tipd !== 4,
  });
}
