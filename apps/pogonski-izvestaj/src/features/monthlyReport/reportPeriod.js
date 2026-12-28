import { reportYear } from "./reportValues";

export const allowMonthlyReportTestYear = import.meta.env.DEV && import.meta.env.VITE_PGI_TEST_YEAR_2099 === "1";

export function monthlyReportPeriod(params, today = new Date()) {
  const month = Number(params.get("month"));
  return {
    month: Number.isInteger(month) && month >= 1 && month <= 12
      ? month : today.getMonth() || 12,
    year: reportYear(params.get("year"), allowMonthlyReportTestYear, today),
  };
}