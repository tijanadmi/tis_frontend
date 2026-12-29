import YearSelect from "../monthlyReport/MonthlyReportYearSelect";
import MonthSelect from "@tis/ui/MonthSelect";
import TableOperations from "@tis/ui/TableOperations";
import MonthlyReportBack from "../monthlyReport/MonthlyReportBack";

function MonthT4TableOperation() {
  return (
    <>
      <TableOperations>
        <MonthSelect />
        <YearSelect></YearSelect>
        <MonthlyReportBack />
      </TableOperations>
    </>
  );
}

export default MonthT4TableOperation;
