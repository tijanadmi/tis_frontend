import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { preparationAccess } from "../../services/preparationAccess";
import { getMonthlyHistory } from "../../services/apiMMPreparation";
import { historyKey } from "./report";

export function useHistory(params) {
  const scope = useSyncExternalStore(preparationAccess.subscribe, preparationAccess.current);
  return useQuery({
    queryKey: historyKey(scope, params),
    queryFn: ({ signal }) => getMonthlyHistory(params, signal, scope),
    enabled: scope.status === "ready",
    retry: false, gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false,
  });
}
