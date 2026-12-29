import DashboardPILayout from "../features/dashboardPI/DashboardPILayout";
import DashboardDayOperation from "../features/dashboardDay/DashboardDayOperation";
import MonthlyReportLayout from "../features/monthlyReport/MonthlyReportLayout";

function DashboardPI() {
  return (
    <MonthlyReportLayout title="Погонски извештај" controls={<DashboardDayOperation />}>
      <DashboardPILayout />
    </MonthlyReportLayout>
  );
}

export default DashboardPI;
