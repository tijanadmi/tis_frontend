import MonthT1Table from "../features/monthT1/MonthT1Table";
import MonthT1TableOperations from "../features/monthT1/MonthT1TableOperations";
import MonthlyReportLayout from "../features/monthlyReport/MonthlyReportLayout";

function MonthT1() {
  return (
    <MonthlyReportLayout detail title="Месечни извештај - Испади и кварови" controls={<MonthT1TableOperations />}>
      <MonthT1Table />
    </MonthlyReportLayout>
  );
}

export default MonthT1;