import { Fragment } from "react";
import styled from "styled-components";
import Table from "@tis/ui/Table";
import { isReportEventEnd } from "./reportEventGrouping";

const Opis = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  color: var(--color-grey-500);
  font-size: 1.2rem;
  margin: 0;
  padding-inline: .75rem;
  border-bottom: 1px solid var(--color-grey-300);
  padding-block: .25rem .4rem;
  grid-column: 1 / -1;
  overflow-wrap: anywhere;
`;

export default function MonthlyReportTableBody({ rows, nextRow, Row, commission }) {
  return (
    <Table.Body data={rows} render={(row, index) => (
      <Fragment key={row.id_pi_dd}>
        <Row pk={row} commission={commission} />
        {isReportEventEnd(row, rows[index + 1] ?? nextRow) && (
          <Opis data-report-event-description>{row.description}</Opis>
        )}
      </Fragment>
    )} />
  );
}