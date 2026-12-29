import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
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
  const query = useQuery({
    queryKey: ["monthlyReport", paged ? "page" : "full", point, commission, month, year, filter, ...(paged ? [page] : [])],
    queryFn: () => paged
      ? pageFetchers[point - 1](month, year, page, filter, commission)
      : fullFetchers[point - 1](month, year, filter, commission),
  });
  const { data: rows = [], count = 0 } = query.data ?? {};
  return {
    isLoading: query.isLoading, error: query.error, count,
    commission, month, year, dogadjaji: rows,
  };
}