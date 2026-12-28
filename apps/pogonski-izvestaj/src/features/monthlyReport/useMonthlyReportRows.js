import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { PAGE_SIZE } from "@tis/utils/constants";
import { getT1ForMonthFilter, getT2ForMonthFilter, getT3ForMonthFilter } from "../../services/apiMM";
import { monthlyReportCommission } from "../../services/monthlyReportCommission";
import { monthlyReportPeriod } from "./reportPeriod";

const fetchers = [getT1ForMonthFilter, getT2ForMonthFilter, getT3ForMonthFilter];

export function useMonthlyReportRows(point, paged = false) {
  const [params] = useSearchParams();
  const commission = monthlyReportCommission(params.get("komisija"));
  const filter = params.get("funp") || "all";
  const { month, year } = monthlyReportPeriod(params);
  const query = useQuery({
    queryKey: ["monthlyReport", "full", point, commission, month, year, filter],
    queryFn: () => fetchers[point - 1](month, year, filter, commission),
  });
  const { data: rows = [], count = 0, durationTotal = null } = query.data ?? {};
  const page = Math.max(1, Number(params.get("page")) || 1);
  return {
    isLoading: query.isLoading, error: query.error, count, durationTotal,
    commission, month, year,
    dogadjaji: paged ? rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) : rows,
  };
}