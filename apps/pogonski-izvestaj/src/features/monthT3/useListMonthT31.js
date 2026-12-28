import { useMonthlyReportRows } from "../monthlyReport/useMonthlyReportRows";

export function useListMonthT31() { return useMonthlyReportRows(3, true); }
