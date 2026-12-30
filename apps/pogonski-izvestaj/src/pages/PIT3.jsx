import PIT3Table from "../features/PIT3/PIT3Table";
import DayT3TableOperation from "../features/dayT3/DayT3TableOperations";
import MonthlyReportLayout from "../features/monthlyReport/MonthlyReportLayout";

function PIT3() {
  return (
    <MonthlyReportLayout detail dashboard="/pogonski" title="Погонски извештај - Дужи кварови" controls={<DayT3TableOperation />}>
      <PIT3Table />
    </MonthlyReportLayout>
  );
}

export default PIT3;
