import { useSearchParams } from "react-router-dom";
import Select from "@tis/ui/Select";
import { allowMonthlyReportTestYear, monthlyReportPeriod } from "./reportPeriod";

export default function MonthlyReportYearSelect() {
  const [params, setParams] = useSearchParams();
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 16 }, (_, i) => currentYear - i);
  if (allowMonthlyReportTestYear) years.unshift(2099);
  const { year } = monthlyReportPeriod(params);
  if (!years.includes(year)) years.push(year);
  return <Select
    type="white"
    value={String(year)}
    options={years.map(value => ({ value, label: String(value) }))}
    onChange={event => {
      const next = new URLSearchParams(params);
      next.set("year", event.target.value);
      next.delete("page");
      setParams(next);
    }}
  />;
}