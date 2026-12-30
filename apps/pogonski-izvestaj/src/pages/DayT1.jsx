import DayT1Table from "../features/dayT1/DayT1Table";
import DayT1TableOperations from "../features/dayT1/DayT1TableOperations";
import MonthlyReportLayout from "../features/monthlyReport/MonthlyReportLayout";

function DayT1() {
  return (
    <MonthlyReportLayout detail dashboard="/dnevni" title="Дневни извештај - Испади и кварови" controls={<DayT1TableOperations />}>
      <DayT1Table />
    </MonthlyReportLayout>
  );
}

export default DayT1;
