import { monthlyReportPeriod } from "../monthlyReport/reportPeriod";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { monthlyReportCommission } from "../../services/monthlyReportCommission";
import { getT4ForMonthFilter } from "../../services/apiMM";

export function useListMonthT4() {
  const [searchParams] = useSearchParams();
  const commission = monthlyReportCommission(searchParams.get("komisija"));

  const { month, year } = monthlyReportPeriod(searchParams);


  // QUERY
  const {
    isLoading,
    data: { data: dogadjaji, count } = { data: [], count: 0 }, // Podrazumevane vrednosti
    error,
  } = useQuery({
    queryKey: ["monthlyReport", "useListMonthT4", commission, month, year],
    queryFn: () => getT4ForMonthFilter(month, year, commission),
  });

  // console.log("reservations", reservations)
  return { isLoading, error, dogadjaji, count };
}
