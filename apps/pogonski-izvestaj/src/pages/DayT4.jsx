import DayT4Table from "../features/dayT4/DayT4Table";
import DayT4TableOperations from "../features/dayT4/DayT4TableOperations";
import MonthlyReportLayout from "../features/monthlyReport/MonthlyReportLayout";

function DayT4() {
  return (
    <MonthlyReportLayout detail dashboard="/dnevni" title="Дневни извештај - Проблематика погона мреже" controls={<DayT4TableOperations />}>
      <DayT4Table />
    </MonthlyReportLayout>
  );
}

export default DayT4;
