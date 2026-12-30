import { useNavigate, useSearchParams } from "react-router-dom";
import { HistoryIcon, PreparationHistoryAction } from "../features/monthlyPreparation/MonthlyPreparationHistory";
import { monthlyReportPeriod } from "../features/monthlyReport/reportPeriod";
import { historyFilters } from "../features/monthlyHistory/report.js";
import DashboardLayout from "../features/dashboard/DashboardLayout";
import DashboardOperation from "../features/dashboard/DashboardOperation";
import MonthlyReportLayout from "../features/monthlyReport/MonthlyReportLayout";

function Dashboard() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const query = new URLSearchParams({ ...historyFilters(params, monthlyReportPeriod(params)), tipd: 0 });
  const action = <PreparationHistoryAction onClick={() => navigate(`/mesecni/istorija?${query}`)}>
    <HistoryIcon /> Историја измена
  </PreparationHistoryAction>;
  return (
    <MonthlyReportLayout title="Месечни извештај" titleAction={action} controls={<DashboardOperation />}>
      <DashboardLayout />
    </MonthlyReportLayout>
  );
}

export default Dashboard;