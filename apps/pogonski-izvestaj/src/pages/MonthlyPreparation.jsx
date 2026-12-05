import { useState } from "react";
import styled from "styled-components";
import Heading from "@tis/ui/Heading";
import Button from "@tis/ui/Button";
import Spinner from "@tis/ui/Spinner";
import SpinnerMini from "@tis/ui/SpinnerMini";
import Empty from "@tis/ui/Empty";
import { PAGE_SIZE } from "@tis/utils/constants";
import MonthlyPreparationControls, {
  MonthlyPreparationFilter,
  MonthlyPreparationPagination,
} from "../features/monthlyPreparation/MonthlyPreparationControls";
import MonthlyPreparationTable from "../features/monthlyPreparation/MonthlyPreparationTable";
import MonthlyPreparationDetails from "../features/monthlyPreparation/MonthlyPreparationDetails";
import {
  useMonthlyPreparation,
  usePreparationCommissions,
} from "../features/monthlyPreparation/useMonthlyPreparation";

const Page = styled.section`
  min-width: 0;
  display: grid;
  gap: .85rem;
`;

const Summary = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .5rem 1.25rem;
  font-size: 1.35rem;
`;

const Notice = styled.div`
  display: flex;
  gap: .8rem;
  align-items: center;
  flex-wrap: wrap;
  font-size: 1.35rem;
`;

const points = [1, 2, 3, 4];

function initialPeriod() {
  const now = new Date();
  const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return { year: String(previousMonth.getFullYear()), month: previousMonth.getMonth() + 1, tipd: 1 };
}

function matchesEvent(event, filter) {
  const groupValues = [event.kljuc.id1, event.kljuc.datizv, event.mrc, event.tekst, event.opist4];
  const matches = (value) => value?.toLocaleLowerCase("sr").includes(filter);
  return groupValues.some(matches) || event.stavke.some((item) => [
    item.id2, item.opis, item.original.ob_sif, item.original.nazob,
    item.original.polje_trafo, item.original.polje, item.original.nazvrpd,
    item.original.uzrok1, item.original.razlog,
  ].some(matches));
}

function eventKey(event) {
  return JSON.stringify(event.kljuc);
}

function PreparationResults({ data, commission, fetching }) {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("");
  const [selection, setSelection] = useState(null);

  const search = filter.trim().toLocaleLowerCase("sr");
  const groups = search ? data.dogadjaji.filter((event) => matchesEvent(event, search)) : data.dogadjaji;
  const pageCount = Math.max(1, Math.ceil(groups.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleGroups = groups.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const matchingEvent = selection && visibleGroups.find((event) => eventKey(event) === selection.event);
  const event = matchingEvent || visibleGroups[0];
  const matchingItem = matchingEvent?.stavke.find((item) => item.id_pi_dd === selection.item);
  const selected = event ? { event, item: matchingItem ?? event.stavke[0] ?? null } : null;

  function changePage(nextPage) {
    setPage(nextPage);
    setSelection(null);
  }

  function changeFilter(value) {
    setFilter(value);
    changePage(1);
  }

  return (
    <>
      <Summary>
        <span>Догађаји: <strong>{data.totalGroups}</strong></span>
        <span>Ставке: <strong>{data.totalRows}</strong></span>
        {search && <span>Пронађени догађаји: <strong>{groups.length}</strong></span>}
        {fetching && <span role="status" aria-label="Освежавање података"><SpinnerMini /></span>}
      </Summary>
      {data.totalGroups > 0 && <MonthlyPreparationFilter value={filter} onChange={changeFilter} />}
      {visibleGroups.length === 0 ? <Empty resourceName="догађај" /> : (
        <>
          <MonthlyPreparationTable groups={visibleGroups} tipd={data.tipd}
            commission={commission} selected={selected}
            onSelect={(group, item) => setSelection({ event: eventKey(group), item: item?.id_pi_dd })} />
          <MonthlyPreparationPagination page={currentPage} pageCount={pageCount} onPageChange={changePage} />
          <MonthlyPreparationDetails selected={selected} commission={commission} tipd={data.tipd} />
        </>
      )}
    </>
  );
}

export default function MonthlyPreparation() {
  const [period, setPeriod] = useState(initialPeriod);
  const commissions = usePreparationCommissions();
  const year = Number(period.year);
  const validYear = /^\d{1,4}$/.test(period.year) && year >= 1 && year <= 9999
    && !(year === 9999 && period.month === 12);
  const supportedPoints = commissions.data?.podrzaneTacke ?? points;
  const dataQuery = useMonthlyPreparation(
    { ...period, year },
    commissions.isSuccess && validYear && supportedPoints.includes(period.tipd),
  );
  const errorQuery = commissions.isError ? commissions : (validYear && dataQuery.isError ? dataQuery : null);
  const data = dataQuery.data;
  const commission = data?.aktivnaKomisija ?? commissions.data?.aktivnaKomisija;

  return (
    <Page>
      <Heading as="h1">Припрема месечног извештаја</Heading>
      <MonthlyPreparationControls period={period} points={supportedPoints}
        onPeriodChange={(field, value) => setPeriod((current) => ({ ...current, [field]: value }))} />
      {commission && <Summary>Активна комисија: <strong>{commission.naziv} ({commission.sifra})</strong></Summary>}
      {!validYear && <Notice role="status">Унесите годину од 1 до 9999. Децембар 9999. није доступан.</Notice>}
      {errorQuery ? (
        <Notice role="alert">
          <span>{errorQuery.error.status ? errorQuery.error.message : "Подаци нису могли да се учитају."}</span>
          <Button size="small" variation="secondary" onClick={() => errorQuery.refetch()}>Покушај поново</Button>
        </Notice>
      ) : commissions.isLoading || (validYear && dataQuery.isLoading) ? (
        <div role="status" aria-label="Учитавање података"><Spinner /></div>
      ) : validYear && data && (
        <PreparationResults key={`${year}-${period.month}-${period.tipd}`}
          data={data} commission={commission} fetching={dataQuery.isFetching} />
      )}
    </Page>
  );
}
