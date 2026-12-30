import { Fragment } from "react";
import styled from "styled-components";
import DayT4Row from "./DayT4Row";
import Table from "../monthlyReport/MonthlyReportTable";
import Menus from "@tis/ui/Menus";
// import { useSearchParams } from "react-router-dom";

import { useListDayT4 } from "./useListDayT4";
import Spinner from "@tis/ui/Spinner";
import Pagination from "@tis/ui/Pagination";
import Empty from "@tis/ui/Empty";

const StackedH = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  font-size: 1.2rem;
`;

// const Opis = styled.div`
//   display: flex;
//   flex-direction: column;
//   gap: 0.2rem;
//   color: var(--color-grey-500);
//   font-size: 1.2rem;
//   margin-left: 20px; /* Dodaje levi margin */
//   border-bottom: 1px solid var(--color-grey-300); /* Dodaje crtu ispod */
//   padding-bottom: 4px; /* Razmak između teksta i crte */
// `;

function DayT4Table() {
  const { dogadjaji, isLoading, count } = useListDayT4();
  // const [searchParams] = useSearchParams();

  if (isLoading) return <Spinner />;
  // console.log("Dnevni T4:", dogadjaji);
  // console.log('count:', count);
  if (count === 0) return <Empty resourceName="дневни Т4" />;

  return (
    <Menus>
      <Table point={4} variant="daily">
        <Table.Header>
          <StackedH>
            <span>Ст.</span>
          </StackedH>
          <StackedH>Диспечерски центри</StackedH>
        </Table.Header>

        <Table.Body
          data={dogadjaji}
          //
          render={(pk) => (
            <Fragment key={pk.id}>
              <DayT4Row key={pk.id} pk={pk} />
              <div data-report-event-description>{pk.tekst}</div>
            </Fragment>
          )}
        />

        <Table.Footer>
          <Pagination count={count} />
        </Table.Footer>
      </Table>
    </Menus>
  );
}

export default DayT4Table;
