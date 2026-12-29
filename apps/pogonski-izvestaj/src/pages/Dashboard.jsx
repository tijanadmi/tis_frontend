import DashboardLayout from "../features/dashboard/DashboardLayout";
import DashboardOperation from "../features/dashboard/DashboardOperation";
import MonthlyReportLayout from "../features/monthlyReport/MonthlyReportLayout";

function Dashboard() {
  return (
    <MonthlyReportLayout title="Месечни извештај" controls={<DashboardOperation />}>
      <DashboardLayout />
    </MonthlyReportLayout>
  );
}

export default Dashboard;