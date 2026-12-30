import { Fragment } from "react";
import styled from "styled-components";
import DayT2Row from "./DayT2Row";
import Table from "../monthlyReport/MonthlyReportTable";
import Menus from "@tis/ui/Menus";
// import { useSearchParams } from "react-router-dom";

import { useListDayT2 } from "./useListDayT2";
import Spinner from "@tis/ui/Spinner";
import Pagination from "@tis/ui/Pagination";
import Empty from "@tis/ui/Empty";

const StackedH = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  font-size: 1.2rem;
`;

function DayT2Table() {
  const { dogadjaji, isLoading, count } = useListDayT2();
  // const [searchParams] = useSearchParams();

  if (isLoading) return <Spinner />;
  // console.log("Dnevni T1:", dogadjaji);
  // console.log('count:', count);
  if (count === 0) return <Empty resourceName="дневни Т2" />;

  // 1) FILTER
  // const filterValue = searchParams.get("funp") || "all";

  // let filteredDogadjaji;
  // if (filterValue === "all") filteredDogadjaji = dogadjaji;
  // if (filterValue === "DV")
  //   filteredDogadjaji = dogadjaji.filter((dogadjaj) => dogadjaj.fup === "DV");
  // if (filterValue === "TR")
  //   filteredDogadjaji = dogadjaji.filter((dogadjaj) => dogadjaj.fup === "TR");
  // if (filterValue === "SP")
  //   filteredDogadjaji = dogadjaji.filter((dogadjaj) => dogadjaj.fup === "SP");
  // if (filterValue === "SS")
  //   filteredDogadjaji = dogadjaji.filter((dogadjaj) => dogadjaj.fup === "SS");

  return (
    <Menus>
      <Table point={2} variant="daily">
        <Table.Header>
          <StackedH>
            <span>Ст.</span>
          </StackedH>
          <StackedH>
            <span>Бр.</span>
          </StackedH>
          <StackedH>
            <span>Поч.</span>
            <span>Крај</span>
          </StackedH>
          <StackedH>
            <span></span>
            <span></span>
          </StackedH>
          <StackedH>
            <span>Трај.</span>
          </StackedH>
          <StackedH>
            <span>Објекат</span>
            <span></span>
          </StackedH>
          <StackedH>
            <span>Поље/Трафо</span>
            <span></span>
          </StackedH>
          <StackedH>
            <span>Врста догађаја</span>
          </StackedH>
          <StackedH>
            <span>Група разлога</span>
            <span>Разлог</span>
          </StackedH>
        </Table.Header>

        <Table.Body
          data={dogadjaji}
          //
          render={(pk) => (
            <Fragment key={pk.id}>
              <DayT2Row key={pk.id} pk={pk} />
              <div data-report-event-description>{pk.description}</div>
            </Fragment>
          )}
        />

        {/* <Table.Footer>
          <Pagination count={count} />
        </Table.Footer> */}
      </Table>
    </Menus>
  );
}

export default DayT2Table;
