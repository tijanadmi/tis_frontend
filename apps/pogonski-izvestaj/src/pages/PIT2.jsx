import PIT2Table from "../features/PIT2/PIT2Table";
import DayT2TableOperations from "../features/dayT2/DayT2TableOperations";
import MonthlyReportLayout from "../features/monthlyReport/MonthlyReportLayout";

function PIT2() {
  return (
    <MonthlyReportLayout detail dashboard="/pogonski" title="Погонски извештај - Искључења и укључења" controls={<DayT2TableOperations />}>
      <PIT2Table />
    </MonthlyReportLayout>
  );
}

export default PIT2;
