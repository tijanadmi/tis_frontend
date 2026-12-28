import Filter from "@tis/ui/Filter";
import YearSelect from "../monthlyReport/MonthlyReportYearSelect";
import MonthSelect from "@tis/ui/MonthSelect";
import TableOperations from "@tis/ui/TableOperations";
// import ButtonText from "@tis/ui/ButtonText";
import { useMoveBack } from "@tis/hooks/useMoveBack";

function MonthT2TableOperation() {
  const moveBack = useMoveBack();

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
        {/* <ButtonText onClick={moveBack}>&larr; Изађи</ButtonText> */}
      </TableOperations>
    </>
  );
}

export default MonthT2TableOperation;
