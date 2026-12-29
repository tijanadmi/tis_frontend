import MonthT3Table from "../features/monthT3/MonthT3Table";
import MonthT3TableOperations from "../features/monthT3/MonthT3TableOperations";
import MonthlyReportLayout from "../features/monthlyReport/MonthlyReportLayout";

function MonthT3() {
  return (
    <MonthlyReportLayout detail title="Месечни извештај - Дужи кварови" controls={<MonthT3TableOperations />}>
      <MonthT3Table />
    </MonthlyReportLayout>
  );
}

export default MonthT3;