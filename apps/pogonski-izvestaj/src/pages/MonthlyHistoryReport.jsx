import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import styled from "styled-components";
import Select from "@tis/ui/Select";
import MonthSelect from "@tis/ui/MonthSelect";
import YearSelect from "../features/monthlyReport/MonthlyReportYearSelect";
import MonthlyReportLayout, { ReportControls } from "../features/monthlyReport/MonthlyReportLayout";
import { monthlyReportPeriod } from "../features/monthlyReport/reportPeriod";
import { monthlyReportCommissions } from "../services/monthlyReportCommission";
import { preparationAccess } from "../services/preparationAccess";
import { HiChevronLeft, HiChevronRight } from "react-icons/hi2";
import ButtonIcon from "@tis/ui/ButtonIcon";
import HistoryTable from "../features/monthlyHistory/HistoryEvent";
import { groupEvents, historyFilters, nextOffsets } from "../features/monthlyHistory/report";
import { useHistory } from "../features/monthlyHistory/useHistory";

const Summary = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: .5rem 1.5rem;
  font-size: 1.3rem;
  padding: .5rem 0;
  border-block: 1px solid var(--color-grey-300);
  nav { display: flex; align-items: center; gap: .7rem; margin-left: auto; }
`;
const Results = styled.div`
  min-height: 0;
  overflow: auto;
  /* All point tables share this scrollport so their headers stick in turn. */
  && [data-monthly-report-table] { overflow: visible; scrollbar-gutter: auto; }
  && [role="table"] { container-type: inline-size; }
  && [role="table"] > section > [data-report-event-description] {
    border-bottom: 0;
    line-height: 1.45;
  }
  h2 { position: sticky; left: 0; }
  scrollbar-gutter: stable;
  font-size: 1.3rem;
  line-height: 1.5;
  h2 { font-size: 1.55rem; margin-block: .7rem .4rem; }
  > p { margin-block: .6rem; }
`;
const Section = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex: 1;
  nav button {
    display: inline-grid;
    place-items: center;
    padding: .2rem;
    svg { width: 1.6rem; height: 1.6rem; color: var(--color-grey-800); }
    &:disabled { opacity: .4; background: transparent; cursor: default; }
  }
  [role="region"] button {
    padding: .3rem .7rem;
    border: 1px solid var(--color-grey-300);
    border-radius: 5px;
    background: var(--color-grey-0);
    color: var(--color-grey-800);
    &:enabled:hover { background: var(--color-grey-100); }
    &:disabled { opacity: .55; }
  }
  :focus-visible { outline: 2px solid #60a5fa; outline-offset: 1px; }
`;

function Filters({ filters, setParams }) {
  function select(name, options) {
    return <Select type="white" value={filters[name]}
      options={options.map((label, value) => ({ label, value }))}
      onChange={e => setParams({ ...filters, [name]: e.target.value })} />;
  }
  return <ReportControls>
    <label>Месец <MonthSelect /></label>
    <label>Година <YearSelect /></label>
    <label>Комисија {select("komisija", monthlyReportCommissions)}</label>
    <label>Тачка извештаја {select("tipd", ["Све тачке", "Т1", "Т2", "Т3", "Т4"])}</label>
  </ReportControls>;
}

function HistoryPages({ filters }) {
  const [pages, setPages] = useState([{ cursor: null, offsets: {} }]);
  const { cursor, offsets } = pages.at(-1);
  const query = useHistory(cursor ? { ...filters, cursor } : filters);
  const page = query.data;
  const totalPages = page ? Math.ceil(page.totalGroups / 20) : "—";
  return <Section data-monthly-report-table>
    <Summary>
      <span>Догађаји <strong>{page?.totalGroups ?? "—"}</strong></span>
      <span>Догађаји са WEB изменама <strong>{page?.groupsWithHistory ?? "—"}</strong></span>
      <nav aria-label="Странице историје">
        <ButtonIcon type="button" aria-label="Претходна страница" title="Претходна страница"
          disabled={!cursor} onClick={() => setPages(pages.slice(0, -1))}><HiChevronLeft aria-hidden="true" /></ButtonIcon>
        <span aria-live="polite">{totalPages === 0 ? 0 : pages.length} / {totalPages}</span>
        <ButtonIcon type="button" aria-label="Следећа страница" title="Следећа страница" disabled={!page?.nextCursor}
          onClick={() => setPages([...pages, { cursor: page.nextCursor, offsets: nextOffsets(offsets, page.dogadjaji) }])}>
          <HiChevronRight aria-hidden="true" />
        </ButtonIcon>
      </nav>
    </Summary>
    <Results key={cursor} tabIndex={0} role="region" aria-label="Историја догађаја">
      <p>Приказ обухвата WEB измене. Измене непосредно из Oracle Forms апликације нису евидентиране.</p>
      {query.isPending && <p role="status">Учитавање историје…</p>}
      {query.isError && <p role="alert">Историја није могла да се учита. <button type="button" onClick={() => query.refetch()}>Покушај поново</button></p>}
      {page && !page.dogadjaji.length && <p role="status">Нема догађаја за изабране услове.</p>}
      {page && groupEvents(page.dogadjaji).map(({ point, events }) => <section key={point}>
        <h2>Т{point} · Тачка извештаја {point}</h2>
        <HistoryTable point={point} events={events} filters={filters} offset={offsets[point]} />
      </section>)}
    </Results>
  </Section>;
}

export default function MonthlyHistoryReport() {
  const [params, setParams] = useSearchParams();
  const filters = historyFilters(params, monthlyReportPeriod(params));
  useEffect(() => {
    function verify() {
      if (!document.hidden) void preparationAccess.check();
    }
    window.addEventListener("focus", verify);
    window.addEventListener("online", verify);
    document.addEventListener("visibilitychange", verify);
    return () => {
      window.removeEventListener("focus", verify);
      window.removeEventListener("online", verify);
      document.removeEventListener("visibilitychange", verify);
    };
  }, []);
  return <MonthlyReportLayout detail title="Историја измена месечног извештаја"
    controls={<Filters filters={filters} setParams={setParams} />}>
    <HistoryPages key={JSON.stringify(filters)} filters={filters} />
  </MonthlyReportLayout>;
}
