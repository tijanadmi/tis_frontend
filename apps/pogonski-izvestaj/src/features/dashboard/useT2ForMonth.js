import { monthlyReportPeriod } from "../monthlyReport/reportPeriod";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { monthlyReportCommission } from "../../services/monthlyReportCommission";
import { getT2ForMonthForPagination } from "../../services/apiMM";

export function useT2ForMonth() {
  const [searchParams] = useSearchParams();
  const commission = monthlyReportCommission(searchParams.get("komisija"));

  const { month, year } = monthlyReportPeriod(searchParams);

  // PAGINATION
  const page = !searchParams.get("page") ? 1 : Number(searchParams.get("page"));

  // const queryDate = subDays(new Date(), numDays).toISOString();

  const {
    isLoading,
    data: { data: dogadjaji2, count } = { data: [], count: 0 },
  } = useQuery({
    queryFn: () => getT2ForMonthForPagination(month, year, page, undefined, commission),
    queryKey: ["monthlyReport", "useT2ForMonth", commission, month, year, page],
  });

  return { isLoading, dogadjaji2, year, month, count };
}
