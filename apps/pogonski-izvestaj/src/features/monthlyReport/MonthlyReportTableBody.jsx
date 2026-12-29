import { Fragment } from "react";
import Table from "@tis/ui/Table";
import { isReportEventEnd } from "./reportEventGrouping";

export default function MonthlyReportTableBody({ rows, nextRow, Row, commission }) {
  return (
    <Table.Body data={rows} render={(row, index) => (
      <Fragment key={row.id_pi_dd}>
        <Row pk={row} commission={commission} />
        {isReportEventEnd(row, rows[index + 1] ?? nextRow) && (
          <div data-report-event-description>{row.description}</div>
        )}
      </Fragment>
    )} />
  );
}