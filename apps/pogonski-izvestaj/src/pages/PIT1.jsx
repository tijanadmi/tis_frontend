import PIT1Table from "../features/PIT1/PIT1Table";
import DayT1TableOperations from "../features/dayT1/DayT1TableOperations";
import MonthlyReportLayout from "../features/monthlyReport/MonthlyReportLayout";

function PIT1() {
  return (
    <MonthlyReportLayout detail dashboard="/pogonski" title="Погонски извештај - Испади и кварови" controls={<DayT1TableOperations />}>
      <PIT1Table />
    </MonthlyReportLayout>
  );
}

export default PIT1;
