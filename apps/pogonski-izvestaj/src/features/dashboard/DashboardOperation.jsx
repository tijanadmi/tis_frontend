import Select from "@tis/ui/Select";
import YearSelect from "../monthlyReport/MonthlyReportYearSelect";
import MonthSelect from "@tis/ui/MonthSelect";
import { ReportControls as TableOperations } from "../monthlyReport/MonthlyReportLayout";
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
          <Select
            aria-label="Комисија"
            type="white"
            options={monthlyReportCommissions.map((label, id) => ({ value: String(id), label }))}
            value={commission}
            onChange={event => {
              const next = new URLSearchParams(searchParams);
              next.set("komisija", event.target.value);
              next.delete("page");
              setSearchParams(next);
            }}
          />
        </label>
        <MonthSelect />
        <YearSelect></YearSelect>
      </TableOperations>
    </>
  );
}

export default DashboardOperation;
