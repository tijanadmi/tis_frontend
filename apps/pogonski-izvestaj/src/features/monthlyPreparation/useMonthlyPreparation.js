import { useQuery } from "@tanstack/react-query";
import { getMonthlyPreparation, getPreparationCommissions } from "../../services/apiMMPreparation";

const namespace = ["pgi", "mesecni", "priprema"];
const options = {
  staleTime: 60_000,
  retry: (failureCount, error) => failureCount < 1 && !(error.status >= 400 && error.status < 500),
};

export function usePreparationCommissions() {
  return useQuery({
    ...options,
    queryKey: [...namespace, "komisije"],
    queryFn: ({ signal }) => getPreparationCommissions(signal),
  });
}

export function useMonthlyPreparation({ year, month, tipd }, enabled) {
  return useQuery({
    ...options,
    queryKey: [...namespace, "podaci", year, month, tipd],
    queryFn: ({ signal }) => getMonthlyPreparation({ year, month, tipd }, signal),
    enabled,
  });
}
