import MonthT4Table from "../features/monthT4/MonthT4Table";
import MonthT4TableOperations from "../features/monthT4/MonthT4TableOperations";
import MonthlyReportLayout from "../features/monthlyReport/MonthlyReportLayout";

function MonthT4() {
  return (
    <MonthlyReportLayout detail title="Месечни извештај - Проблематика погона мреже" controls={<MonthT4TableOperations />}>
      <MonthT4Table />
    </MonthlyReportLayout>
  );
}

export default MonthT4;