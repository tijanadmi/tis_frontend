import { Fragment, useState } from "react";
import styled from "styled-components";
import Table from "../monthlyReport/MonthlyReportTable";
import MonthT1Row from "../monthT1/MonthT1Row";
import MonthT2Row from "../monthT2/MonthT2Row";
import MonthT3Row from "../monthT3/MonthT3Row";
import MonthT4Row from "../monthT4/MonthT4Row";
import { monthlyReportCommissions } from "../../services/monthlyReportCommission";
import { changeTime, changesByTarget, detailParams, displayValue, reportRow } from "./report";
import { useHistory } from "./useHistory";

const rows = { 1: MonthT1Row, 2: MonthT2Row, 3: MonthT3Row, 4: MonthT4Row };
const Heading = styled.div`
  display: flex;
  flex-direction: column;
  gap: .2rem;
`;

function headers(point) {
  if (point === 4) return ["Ред|бр", "Дог|бр", "Датум|извештаја", "Диспечерски центри"];
  return ["Ред|бр", "Дог|бр1", "Дог|бр2", ...(point === 3 ? ["Датум|Изв."] : []),
    "Почетак|Крај", "Трајање", "Објекат", "Поље/Трафо",
    ...(point === 2 ? ["Врста догађаја", "Група разлога|Разлог"]
      : ["Врста догађаја|Врем. услови", "Група узрока|Узрок"])];
}

const Audit = styled.div`
  background: #f8fafc;
  color: #334155;
  border-left: 3px solid #94a3b8;
  .dark-mode & { background: #182334; color: #dbe5f0; border-color: #536984; }
  font-size: 1.12rem;
  line-height: 1.4;
  padding: .45rem .75rem;
  display: grid;
  grid-template-columns: 13rem 1.2fr .8fr 1.3fr 2fr 2fr;
  gap: .25rem .85rem;
  align-items: start;
  overflow-wrap: anywhere;
  & + & { border-top: 1px solid var(--color-grey-200); }
  time { font-variant-numeric: tabular-nums; white-space: nowrap; }
  small { font-size: 1.02rem; font-weight: 600; }
  pre { white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; max-height: 24rem; overflow: auto; }
  [data-before] { color: #943631; }
  [data-after] { color: #166534; }
  .dark-mode & [data-before] { color: #fca5a5; }
  .dark-mode & [data-after] { color: #86efac; }
  > div { min-width: 0; }
  > aside { grid-column: 5 / -1; }
  @container (max-width: 65rem) {
    grid-template-columns: 13rem 1fr 1fr;
    > aside { grid-column: 2 / -1; }
  }
  @container (max-width: 52rem) {
    grid-template-columns: 1fr 1fr;
    > aside { grid-column: 1 / -1; }
  }
`;
const End = styled.div`
  font-size: 1.12rem;
  color: var(--color-grey-600);
  padding: .45rem .75rem;
  display: flex;
  gap: 1.5rem;
  border-bottom: 2px solid var(--color-grey-400);
`;

function commission(id) {
  const name = monthlyReportCommissions[id];
  return name && name !== "..." ? name : `Комисија ${id}`;
}

function valueText(value, field) {
  if (value.stanje === "null") return "Празно (NULL)";
  if (value.stanje === "empty") return "Празан текст";
  if (value.ucitano === false) return `Дужина у бази: ${value.duzina}`;
  if (value.vrednost === " ") return "Један размак";
  if (field === "vrstaDogadjaja") return value.naziv || "Назив није доступан";
  return displayValue(value).naziv ?? value.vrednost;
}

function Values({ change, data = change }) {
  return <>
    <div data-before><small>Претходно</small><pre>{valueText(data.prethodno, change.polje)}</pre></div>
    <div data-after><small>Ново</small><pre>{valueText(data.novo, change.polje)}</pre></div>
  </>;
}

function FullValues({ change, params, close }) {
  const query = useHistory(params);
  return <>
    <Values change={change} data={query.data} />
    <aside>
      {query.isPending && <span role="status">Учитавање… </span>}
      {query.isError && <span role="alert">Пуне вредности нису доступне. <button type="button" onClick={() => query.refetch()}>Покушај поново</button></span>}
      <button type="button" onClick={close}>Скупи вредности</button>
    </aside>
  </>;
}

function Change({ filters, eventKey, op, change }) {
  const [load, setLoad] = useState(false);
  const more = !change.prethodno.ucitano || !change.novo.ucitano;
  return <Audit data-change={change.obuhvat}>
    <time>{changeTime(op.vreme)}</time>
    <span>{op.korisnik?.trim() && !/^\d+$/.test(op.korisnik.trim()) ? op.korisnik : "Непознат корисник"}</span>
    <span>{op.komisija?.naziv || (op.komisija?.sifra ? commission(op.komisija.sifra) : "—")}</span>
    <strong>{change.obuhvat === "dogadjaj" ? "Догађај" : "Ставка"} · {change.labela}{change.komisijaPolja && ` · ${commission(change.komisijaPolja)}`}</strong>
    {load ? <FullValues change={change} params={detailParams(filters, eventKey, change)} close={() => setLoad(false)} /> :
      <><Values change={change} />
        {more && <aside><button type="button" onClick={() => setLoad(true)}>Учитај пуне вредности</button></aside>}
      </>}
  </Audit>;
}

function EventRows({ event, filters, first }) {
  const { kljuc, zaglavlje, stavke, operacije } = event;
  const Row = rows[kljuc.tipd];
  const targets = changesByTarget(operacije);
  const changes = id => targets.get(id)?.map(({ op, change }) =>
    <Change key={JSON.stringify([op.idOperacije, change.idIstorije])}
      filters={filters} eventKey={kljuc} op={op} change={change} />);
  return <>
    {kljuc.tipd === 4 ? <Row pk={reportRow(event, null, first)} /> :
      stavke.map((item, index) => <Fragment key={item.idPiDd}>
        <Row pk={reportRow(event, item, first + index)} commission={filters.komisija} />
        {changes(item.idPiDd)}
      </Fragment>)}
    <div data-report-event-description>{zaglavlje.opis}</div>
    {changes(null)}
    <End data-event-end>
      {zaglavlje.izabraneKomisije && <span>Изабране комисије · {zaglavlje.izabraneKomisije.map(commission).join(", ") || "—"}</span>}
      {!operacije.length && <span>Нема евидентираних WEB измена</span>}
    </End>
  </>;
}

export default function HistoryTable({ point, events, filters, offset = 0 }) {
  let first = offset + 1;
  const groups = events.map(event => {
    const group = { event, first };
    first += point === 4 ? 1 : event.stavke.length;
    return group;
  });
  return <Table point={point}>
    <Table.Header>{headers(point).map(title =>
      <Heading key={title}>{title.split("|").map(line => <span key={line}>{line}</span>)}</Heading>)}</Table.Header>
    <Table.Body data={groups} render={({ event, first }) =>
      <EventRows key={JSON.stringify(event.kljuc)} event={event} filters={filters} first={first} />} />
  </Table>;
}
