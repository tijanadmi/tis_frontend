import DashboardDayLayout from "../features/dashboardDay/DashboardDayLayout";
import DashboardDayOperation from "../features/dashboardDay/DashboardDayOperation";
import MonthlyReportLayout from "../features/monthlyReport/MonthlyReportLayout";

function DashboardDay() {
  return (
    <MonthlyReportLayout title="Дневни извештај" controls={<DashboardDayOperation />}>
      <DashboardDayLayout />
    </MonthlyReportLayout>
  );
}

export default DashboardDay;
