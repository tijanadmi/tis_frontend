import Filter from "@tis/ui/Filter";
import YearSelect from "../monthlyReport/MonthlyReportYearSelect";
import MonthSelect from "@tis/ui/MonthSelect";
import { ReportControls as TableOperations } from "../monthlyReport/MonthlyReportLayout";

function MonthT2TableOperation() {
  return (
    <>
      <TableOperations>
        <Filter
          filterField="funp"
          options={[
            { value: "all", label: "Сви" },
            { value: "DV", label: "ДВ/КБ" },
            { value: "TR", label: "ТР/ТРП" },
            { value: "SP", label: "СП" },
            { value: "SS", label: "СС" },
            { value: "O", label: "Остало" },
          ]}
        />
        <MonthSelect />
        <YearSelect></YearSelect>
      </TableOperations>
    </>
  );
}

export default MonthT2TableOperation;
