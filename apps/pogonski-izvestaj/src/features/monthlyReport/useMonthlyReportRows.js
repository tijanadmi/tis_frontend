import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { PAGE_SIZE } from "@tis/utils/constants";
import {
  getT1ForMonthFilter, getT2ForMonthFilter, getT3ForMonthFilter,
  getT1ForMonthForPagination, getT2ForMonthForPagination, getT3ForMonthForPagination,
} from "../../services/apiMM";
import { monthlyReportCommission } from "../../services/monthlyReportCommission";
import { monthlyReportPeriod } from "./reportPeriod";

const fullFetchers = [getT1ForMonthFilter, getT2ForMonthFilter, getT3ForMonthFilter];
const pageFetchers = [getT1ForMonthForPagination, getT2ForMonthForPagination, getT3ForMonthForPagination];

export function useMonthlyReportRows(point, paged = false) {
  const [params] = useSearchParams();
  const commission = monthlyReportCommission(params.get("komisija"));
  const filter = params.get("funp") || "all";
  const { month, year } = monthlyReportPeriod(params);
  const page = Math.max(1, Number(params.get("page")) || 1);
  const pageKey = ["monthlyReport", "page", point, commission, month, year, filter];
  const query = useQuery({
    queryKey: paged ? [...pageKey, page] : ["monthlyReport", "full", point, commission, month, year, filter],
    queryFn: () => paged
      ? pageFetchers[point - 1](month, year, page, filter, commission)
      : fullFetchers[point - 1](month, year, filter, commission),
  });
  const { data: rows = [], count = 0 } = query.data ?? {};
  // A page boundary may fall inside an event. Read the next page using the
  // same cache key as ordinary navigation, without loading the whole month.
  const needsNextRow = paged && rows.length > 0 && count > page * PAGE_SIZE;
  const next = useQuery({
    queryKey: [...pageKey, page + 1],
    queryFn: () => pageFetchers[point - 1](month, year, page + 1, filter, commission),
    enabled: needsNextRow,
  });
  const nextRow = needsNextRow ? next.data?.data?.[0] : undefined;
  const boundaryError = needsNextRow && next.isSuccess && !nextRow
    ? new Error("Unable to verify the next report item") : null;
  return {
    isLoading: query.isLoading || (needsNextRow && next.isPending),
    error: query.error || (needsNextRow ? next.error || boundaryError : null), count,
    commission, month, year, dogadjaji: rows, nextRow,
  };
}