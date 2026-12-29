import DaySelect from "@tis/ui/DaySelect";
import MrcSelect from "../lovs/MrcSelect";
import { ReportControls as TableOperations } from "../monthlyReport/MonthlyReportLayout";

function DashboardDayOperation() {
  return (
    <>
      <TableOperations>
        <MrcSelect />
        <DaySelect />
      </TableOperations>
    </>
  );
}

export default DashboardDayOperation;
