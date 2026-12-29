import Filter from "@tis/ui/Filter";
import YearSelect from "../monthlyReport/MonthlyReportYearSelect";
import MonthSelect from "@tis/ui/MonthSelect";
import TableOperations from "@tis/ui/TableOperations";
import MonthlyReportBack from "../monthlyReport/MonthlyReportBack";

function MonthT3TableOperation() {
  return (
    <>
      <TableOperations>
        <Filter
          filterField="funp"
          options={[
            { value: "all", label: "Сви" },
            { value: "DV", label: "ДВП/КБП" },
            { value: "TR", label: "ТРП" },
            { value: "SP", label: "СП" },
            { value: "SS", label: "СС" },
            { value: "O", label: "Остало" },
          ]}
        />
        <MonthSelect />
        <YearSelect></YearSelect>
        <MonthlyReportBack />
      </TableOperations>
    </>
  );
}

export default MonthT3TableOperation;
