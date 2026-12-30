import DayT2Table from "../features/dayT2/DayT2Table";
import DayT2TableOperations from "../features/dayT2/DayT2TableOperations";
import MonthlyReportLayout from "../features/monthlyReport/MonthlyReportLayout";

function DayT2() {
  return (
    <MonthlyReportLayout detail dashboard="/dnevni" title="Дневни извештај - Искључења и укључења" controls={<DayT2TableOperations />}>
      <DayT2Table />
    </MonthlyReportLayout>
  );
}

export default DayT2;
