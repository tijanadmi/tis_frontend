import YearSelect from "../monthlyReport/MonthlyReportYearSelect";
import MonthSelect from "@tis/ui/MonthSelect";
import { ReportControls as TableOperations } from "../monthlyReport/MonthlyReportLayout";

function MonthT4TableOperation() {
  return (
    <>
      <TableOperations>
        <MonthSelect />
        <YearSelect></YearSelect>
      </TableOperations>
    </>
  );
}

export default MonthT4TableOperation;
