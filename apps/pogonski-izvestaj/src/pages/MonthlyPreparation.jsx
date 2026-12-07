import { useEffect, useMemo, useRef, useState } from "react";
import styled, { createGlobalStyle } from "styled-components";
import Heading from "@tis/ui/Heading";
import Button from "@tis/ui/Button";
import Spinner from "@tis/ui/Spinner";
import SpinnerMini from "@tis/ui/SpinnerMini";
import MonthlyPreparationControls, {
  MonthlyPreparationPagination,
} from "../features/monthlyPreparation/MonthlyPreparationControls";
import MonthlyPreparationTable from "../features/monthlyPreparation/MonthlyPreparationTable";
import MonthlyPreparationEditToolbar from "../features/monthlyPreparation/MonthlyPreparationEditToolbar";
import { usePreparationEditSession } from "../features/monthlyPreparation/usePreparationEditSession";
import MonthlyPreparationDetails, { MonthlyPreparationCommissionDecisions } from "../features/monthlyPreparation/MonthlyPreparationDetails";
import {
  useMonthlyPreparation,
  usePreparationCommissions,
  usePreparationEventTypes,
} from "../features/monthlyPreparation/useMonthlyPreparation";

import { eventTime, preparationItemValues, reportDate } from "../features/monthlyPreparation/preparationDisplay";
import {
  createPreparationDraft,
  matchesPreparationDraft,
  preparationGroupKey,
  projectPreparationDraft,
  setPreparationDraftValue,
} from "../features/monthlyPreparation/preparationDraft";
import { canEditPreparationField } from "../features/monthlyPreparation/preparationEditRules";

const PreparationLayout = createGlobalStyle`
  main:has(> div > [data-monthly-preparation]) {
    min-width: 0;
    min-height: 0;
    padding: .75rem clamp(.75rem, 2vw, 2rem);
  }

  @media (min-width: 900px) and (min-height: 650px) {
    main:has(> div > [data-monthly-preparation]) > div {
      height: 100%;
      min-height: 0;
    }
  }
`;

const Page = styled.section`
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: .35rem;

  @media (min-width: 900px) and (min-height: 650px) {
    flex: 1;
  }
`;

const Toolbar = styled.div`
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: .35rem 1rem;
`;

const Title = styled(Heading)`
  font-size: clamp(1.5rem, 1.6vw, 2rem);
  line-height: 1.2;
  font-weight: 600;
  text-align: left;
`;

const Results = styled.div`
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: .15rem;

  @media (min-width: 900px) and (min-height: 650px) {
    flex: 1;
  }
`;

const SplitArea = styled.div`
  display: grid;
  min-width: 0;
  height: max(30rem, 72dvh);
  grid-template-rows: minmax(10rem, var(--table-share)) auto minmax(6rem, var(--details-share));

  @media (min-width: 900px) and (min-height: 650px) {
    flex: 1 1 0;
    height: auto;
    min-height: 17rem;
  }
`;

const TablePane = styled.div`
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: .25rem;
`;

const Splitter = styled.div`
  display: grid;
  place-items: center;
  height: 1.2rem;
  cursor: row-resize;
  touch-action: none;

  &::before {
    content: "";
    width: 100%;
    border-top: 1px solid var(--color-grey-500);
  }

  &:hover::before, &:focus-visible::before {
    border-color: var(--color-grey-800);
  }
`;

const Summary = styled.div`
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: .25rem 1rem;
  font-size: 1.25rem;
`;

const Counts = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .25rem 1.35rem;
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

function matchesEvent(event, filter, tipd, commissionCode) {
  const matches = (value) => value?.toLocaleLowerCase("sr").includes(filter);
  const { datizv, id1 } = event.kljuc;
  if ([id1, datizv, reportDate(datizv), event.mrc, event.tekst, event.opist4].some(matches)) return true;

  return event.stavke.some((item) => {
    const original = item.original;
    const { eventType, duration, note } = preparationItemValues(item, tipd, commissionCode);
    return [
      item.id2, item.opis, original.ob_sif, original.nazob, original.polje_trafo, original.polje,
      original.nazvrpd, eventType, original.vrem_usl, original.gruzr1, original.gruzr2,
      original.uzrok1, original.razlog, original.grraz, note, original.trajanje, duration,
      original.vrepoc, original.vrezav, reportDate(original.vrepoc), reportDate(original.vrezav),
      eventTime(original.vrepoc, tipd === 3), eventTime(original.vrezav, tipd === 3),
    ].some(matches);
  });
}

function eventKey(event) {
  return preparationGroupKey(event.kljuc);
}

const minTableShare = 15;
const maxTableShare = 85;

function PreparationSplitter({ tableShare, onResize }) {
  const dragOffset = useRef(0);

  function resize(value) {
    onResize(Math.max(minTableShare, Math.min(maxTableShare, value)));
  }

  return (
    <Splitter
      role="separator"
      aria-label="Висина табеле"
      aria-orientation="horizontal"
      aria-valuemin={minTableShare}
      aria-valuemax={maxTableShare}
      aria-valuenow={Math.round(tableShare)}
      tabIndex={0}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        dragOffset.current = event.clientY - event.currentTarget.getBoundingClientRect().top;
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const handle = event.currentTarget;
        if (!handle.hasPointerCapture(event.pointerId)) return;
        const area = handle.parentElement.getBoundingClientRect();
        resize(100 * (event.clientY - area.top - dragOffset.current) / (area.height - handle.offsetHeight));
      }}
      onKeyDown={(event) => {
        const values = {
          ArrowUp: tableShare - 5,
          ArrowDown: tableShare + 5,
          Home: minTableShare,
          End: maxTableShare,
        };
        if (!Object.hasOwn(values, event.key)) return;
        event.preventDefault();
        resize(values[event.key]);
      }}
    />
  );
}

function PreparationResults({ data, commission, fetching, filter, pageSize, onPageSizeChange, tableShare, onResize, canEdit, onEdit, lov }) {
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState(null);

  const search = filter.trim().toLocaleLowerCase("sr");
  const groups = search ? data.dogadjaji.filter((event) => matchesEvent(event, search, data.tipd, commission.sifra)) : data.dogadjaji;
  const foundRows = search && data.tipd !== 4
    ? groups.reduce((count, group) => count + group.stavke.length, 0)
    : 0;
  const pageCount = Math.max(1, Math.ceil(groups.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleGroups = groups.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const matchingEvent = selection && visibleGroups.find((event) => eventKey(event) === selection.event);
  const event = matchingEvent || visibleGroups[0];
  const matchingItem = matchingEvent?.stavke.find((item) => item.id_pi_dd === selection.item);
  const selected = event ? { event, item: matchingItem ?? event.stavke[0] ?? null } : null;

  function changePage(nextPage) {
    setPage(nextPage);
    setSelection(null);
  }

  const rowNumber = event
    ? groups.slice(0, groups.indexOf(event)).reduce((count, group) => count + (data.tipd === 4 ? 1 : group.stavke.length), 0)
      + (selected.item?.redniBrojStavke ?? 1)
    : null;

  const tablePane = (
    <TablePane>
      {visibleGroups.length === 0 ? <Notice role="status">{data.dogadjaji.length === 0
        ? "Нема догађаја за изабрани период."
        : "Нема догађаја који одговарају критеријуму претраге."}</Notice> : (
        <MonthlyPreparationTable groups={visibleGroups} tipd={data.tipd}
          commission={commission} selected={selected}
          onSelect={(group, item) => setSelection({ event: eventKey(group), item: item?.id_pi_dd })} />
      )}
      <Summary>
        <Counts>
          <span>Догађаји: <strong>{data.totalGroups}</strong></span>
          {data.tipd !== 4 && <span>Ставке: <strong>{data.totalRows}</strong></span>}
          {rowNumber != null && <span>Ред: <strong>{rowNumber}</strong></span>}
          {search && <span>Пронађени догађаји: <strong>{groups.length}</strong></span>}
          {search && data.tipd !== 4 && <span>Пронађене ставке: <strong>{foundRows}</strong></span>}
          {fetching && <span role="status" aria-label="Освежавање података"><SpinnerMini /></span>}
        </Counts>
        <MonthlyPreparationPagination page={currentPage} pageCount={pageCount} onPageChange={changePage}
          pageSize={pageSize} onPageSizeChange={onPageSizeChange} />
      </Summary>
    </TablePane>
  );

  return (
    <Results>
      <MonthlyPreparationCommissionDecisions event={event} commission={commission} canEdit={canEdit} onEdit={onEdit} />
      {selected ? (
        <SplitArea style={{ "--table-share": tableShare + "fr", "--details-share": (100 - tableShare) + "fr" }}>
          {tablePane}
          <PreparationSplitter tableShare={tableShare} onResize={onResize} />
          <MonthlyPreparationDetails selected={selected} commission={commission} tipd={data.tipd}
            canEdit={canEdit} onEdit={onEdit} lov={lov} />
        </SplitArea>
      ) : tablePane}
    </Results>
  );
}

export default function MonthlyPreparation() {
  const [period, setPeriod] = useState(initialPeriod);
  const [filter, setFilter] = useState("");
  const [pageSize, setPageSize] = useState(20);
  const [tableShare, setTableShare] = useState(76);
  const [local, setLocal] = useState({ draft: null, error: false });
  const dirtyCount = local.draft?.changes.size ?? 0;
  const hasDraft = dirtyCount > 0;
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
  const editSession = usePreparationEditSession({
    year, month: period.month, tipd: period.tipd, commission: commission?.sifra,
    enabled: commissions.isSuccess && validYear && supportedPoints.includes(period.tipd) && Boolean(commission),
    hasDraft,
  });

  const context = { year, month: period.month, tipd: period.tipd, commission: commission?.sifra };
  const draftMatches = matchesPreparationDraft(local.draft, context);
  const canEdit = editSession.canEdit && dataQuery.isSuccess && Boolean(data) &&
    (!dirtyCount || draftMatches);
  const lov = usePreparationEventTypes(period.tipd,
    canEdit && canEditPreparationField(commission?.sifra, period.tipd, "item", "vrstaDogadjaja"));
  const projectedEvents = useMemo(() => data && projectPreparationDraft(data.dogadjaji,
    draftMatches ? local.draft : null, lov.data?.vrste), [data, draftMatches, local.draft, lov.data]);

  useEffect(() => {
    if (!hasDraft) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasDraft]);

  function discardDraft() {
    if (!dirtyCount) return true;
    if (!window.confirm("Да ли желите да одбаците све локалне измене?")) return false;
    setLocal({ draft: null, error: false });
    return true;
  }

  function changePeriod(field, value) {
    if (value === period[field]) return true;
    if (field !== "tipd" && !editSession.canChangePeriod()) return false;
    if (!discardDraft()) return false;
    setPeriod((current) => ({ ...current, [field]: value }));
    return true;
  }

  function editValue(event, itemId, field, value) {
    if (!canEdit || !editSession.canEditNow()) return;
    const key = eventKey(event);
    const serverEvent = data.dogadjaji.find((candidate) => eventKey(candidate) === key);
    if (!serverEvent) return;
    setLocal((current) => {
      try {
        if (current.draft?.changes.size && !matchesPreparationDraft(current.draft, context)) return current;
        const draft = matchesPreparationDraft(current.draft, context) ? current.draft : createPreparationDraft(context);
        return { draft: setPreparationDraftValue(draft, { event: serverEvent, itemId, field, value }), error: false };
      } catch {
        return { ...current, error: true };
      }
    });
  }

  return (
    <Page data-monthly-preparation>
      <PreparationLayout />
      <Toolbar>
        <Title>Припрема месечног извештаја</Title>
        <MonthlyPreparationControls period={period} points={supportedPoints} filter={filter} onFilterChange={setFilter}
          onPeriodChange={changePeriod} periodLocked={editSession.periodLocked} />
      </Toolbar>
      {(editSession.periodLocked || dirtyCount > 0 || (validYear && commission)) &&
        <MonthlyPreparationEditToolbar session={editSession} commission={commission}
          dirtyCount={dirtyCount} onDiscard={discardDraft} />}
      {local.error && <Notice role="alert">Локална измена није могла да се примени на изабрано поље.</Notice>}
      {!validYear && <Notice role="status">Унесите годину од 1 до 9999. Децембар 9999. није доступан.</Notice>}
      {errorQuery && (
        <Notice role="alert">
          <span>{errorQuery.error.status ? errorQuery.error.message : "Подаци нису могли да се учитају."}</span>
          <Button size="small" variation="secondary" onClick={() => errorQuery.refetch()}>Покушај поново</Button>
        </Notice>
      )}
      {!errorQuery && (commissions.isLoading || (validYear && dataQuery.isLoading)) ? (
        <div role="status" aria-label="Учитавање података"><Spinner /></div>
      ) : validYear && data && (!errorQuery || hasDraft) && (
        <PreparationResults key={`${year}-${period.month}-${period.tipd}-${pageSize}-${filter}`}
          data={{ ...data, dogadjaji: projectedEvents }} commission={commission} fetching={dataQuery.isFetching}
          canEdit={canEdit} onEdit={editValue} lov={lov}
          filter={filter} pageSize={pageSize} onPageSizeChange={setPageSize}
          tableShare={tableShare} onResize={setTableShare} />
      )}
    </Page>
  );
}
