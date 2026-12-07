import { useQuery } from "@tanstack/react-query";
import {
  getMonthlyPreparation,
  getPreparationCommissions,
  getPreparationEventTypes,
  getPreparationLock,
} from "../../services/apiMMPreparation";
import { isPreparationPeriod, isPreparationPoint } from "./preparationEditRules";

const namespace = ["pgi", "mesecni", "priprema"];
export const preparationQueryKeys = {
  commissions: () => [...namespace, "komisije"],
  data: (year, month, tipd) => [...namespace, "podaci", year, month, tipd],
  lock: (year, month) => [...namespace, "lock", year, month],
  eventTypes: (tipd) => [...namespace, "vrste-dogadjaja", tipd],
};

const options = {
  staleTime: 60_000,
  retry: (failureCount, error) => failureCount < 1 && !(error.status >= 400 && error.status < 500),
};

export function usePreparationCommissions() {
  return useQuery({
    ...options,
    queryKey: preparationQueryKeys.commissions(),
    queryFn: ({ signal }) => getPreparationCommissions(signal),
  });
}

export function useMonthlyPreparation({ year, month, tipd }, enabled) {
  return useQuery({
    ...options,
    queryKey: preparationQueryKeys.data(year, month, tipd),
    queryFn: ({ signal }) => getMonthlyPreparation({ year, month, tipd }, signal),
    enabled,
  });
}

export function usePreparationLockStatus({ year, month }, enabled) {
  return useQuery({
    ...options,
    staleTime: 0,
    queryKey: preparationQueryKeys.lock(year, month),
    queryFn: ({ signal }) => getPreparationLock({ year, month }, signal),
    enabled: Boolean(enabled) && isPreparationPeriod(year, month),
  });
}

export function usePreparationEventTypes(tipd, enabled) {
  return useQuery({
    ...options,
    queryKey: preparationQueryKeys.eventTypes(tipd),
    queryFn: ({ signal }) => getPreparationEventTypes(tipd, signal),
    enabled: Boolean(enabled) && isPreparationPoint(tipd) && tipd !== 4,
  });
}
