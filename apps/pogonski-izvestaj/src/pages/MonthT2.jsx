import MonthT2Table from "../features/monthT2/MonthT2Table";
import MonthT2TableOperations from "../features/monthT2/MonthT2TableOperations";
import MonthlyReportLayout from "../features/monthlyReport/MonthlyReportLayout";

function MonthT2() {
  return (
    <MonthlyReportLayout detail title="Месечни извештај - Укључења и искључења" controls={<MonthT2TableOperations />}>
      <MonthT2Table />
    </MonthlyReportLayout>
  );
}

export default MonthT2;