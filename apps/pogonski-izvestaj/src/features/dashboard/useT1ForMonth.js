import { monthlyReportPeriod } from "../monthlyReport/reportPeriod";
import { useQuery } from "@tanstack/react-query";
// import { subDays } from "date-fns";
import { useSearchParams } from "react-router-dom";
import { monthlyReportCommission } from "../../services/monthlyReportCommission";
import { getT1ForMonth } from "../../services/apiMM";

export function useT1ForMonth() {
  const [searchParams] = useSearchParams();
  const commission = monthlyReportCommission(searchParams.get("komisija"));

  const { month, year } = monthlyReportPeriod(searchParams);
  // const queryDate = subDays(new Date(), numDays).toISOString();

  const {
    isLoading,
    data: { data: dogadjaji, count } = { data: [], count: 0 },
  } = useQuery({
    queryFn: () => getT1ForMonth(month, year, commission),
    queryKey: ["monthlyReport", "useT1ForMonth", commission, month, year],
  });

  //   console.log("reservations", reservations);
  // console.log("stays", stays);

  // const confirmedStays = stays?.filter(
  //   (stay) => stay.status === "checked-in" || stay.status === "checked-out"
  // );
  // console.log("confirmedStays", confirmedStays);

  return { isLoading, dogadjaji, year, month, count };
}
