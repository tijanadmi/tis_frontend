import YearSelect from "../monthlyReport/MonthlyReportYearSelect";
import MonthSelect from "@tis/ui/MonthSelect";
import TableOperations from "@tis/ui/TableOperations";
import { useSearchParams } from "react-router-dom";
import { monthlyReportCommission, monthlyReportCommissions } from "../../services/monthlyReportCommission";

function DashboardOperation() {
  const [searchParams, setSearchParams] = useSearchParams();
  const commission = monthlyReportCommission(searchParams.get("komisija"));
  return (
    <>
      <TableOperations>
        <label>
          Комисија{" "}
          <select aria-label="Комисија" value={commission} onChange={event => {
            const next = new URLSearchParams(searchParams);
            next.set("komisija", event.target.value);
            next.delete("page");
            setSearchParams(next);
          }}>
            {monthlyReportCommissions.map((label, id) => <option key={id} value={String(id)}>{label}</option>)}
          </select>
        </label>
        <MonthSelect />
        <YearSelect></YearSelect>
      </TableOperations>
    </>
  );
}

export default DashboardOperation;
