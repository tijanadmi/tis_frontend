import DayT3Table from "../features/dayT3/DayT3Table";
import DayT3TableOperation from "../features/dayT3/DayT3TableOperations";
import MonthlyReportLayout from "../features/monthlyReport/MonthlyReportLayout";

function DayT3() {
  return (
    <MonthlyReportLayout detail dashboard="/dnevni" title="Дневни извештај - Дужи кварови" controls={<DayT3TableOperation />}>
      <DayT3Table />
    </MonthlyReportLayout>
  );
}

export default DayT3;
