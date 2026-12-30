import PIT4Table from "../features/PIT4/PIT4Table";
import DayT4TableOperations from "../features/dayT4/DayT4TableOperations";
import MonthlyReportLayout from "../features/monthlyReport/MonthlyReportLayout";

function PIT4() {
  return (
    <MonthlyReportLayout detail dashboard="/pogonski" title="Погонски извештај - Проблематика погона мреже" controls={<DayT4TableOperations />}>
      <PIT4Table />
    </MonthlyReportLayout>
  );
}

export default PIT4;
