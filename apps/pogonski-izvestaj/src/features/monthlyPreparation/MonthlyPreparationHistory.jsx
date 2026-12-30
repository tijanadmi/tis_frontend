import { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { HiOutlineClock } from "react-icons/hi2";
import styled from "styled-components";
import Button from "@tis/ui/Button";
import { PreparationAction } from "./PreparationAction";
import { getPreparationHistory } from "../../services/apiMMPreparation";
import { eventTime, preparationCommissionNames, preparationItemValues, reportDate } from "./preparationDisplay";

const Window = styled.dialog`
  position: fixed;
  inset: 0;
  margin: auto;
  width: min(90rem, 94vw);
  max-height: 88dvh;
  overflow: auto;
  padding: clamp(1.6rem, 4vw, 2.6rem);
  color: var(--color-grey-800);
  background: var(--color-grey-0);
  border: 1px solid var(--color-grey-300);
  border-radius: var(--border-radius-lg);
  box-shadow: var(--shadow-lg);
  &::backdrop { background: var(--backdrop-color); }
  h2 { font-size: 2.4rem; }
  p { margin-block: .6rem; }
  button:focus-visible { outline: 2px solid #60a5fa; outline-offset: 2px; }
`;

const Row = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: .8rem;
  margin-block: .9rem;
`;

const Action = styled(Button)`
  min-height: 4rem;
  padding: .75rem 1.2rem;
  border: 1px solid var(--color-grey-400);
  &:disabled { opacity: .6; cursor: not-allowed; }
  &[aria-selected="true"] { background: #1d4ed8; color: #fff; border-color: #1d4ed8; }
`;

export const PreparationHistoryAction = styled(PreparationAction).attrs({ size: "small", type: "button" })`
  display: inline-flex;
  align-items: center;
  gap: .6rem;
  color: #fff;
  background: #1d4ed8;
  border-color: #1d4ed8;
  &:hover { background: #1e40af; }
`;

const Context = styled.dl`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
  gap: .65rem 1rem;
  margin-block: .8rem;
  padding: 1rem;
  border-radius: var(--border-radius-sm);
  background: var(--color-grey-100);
  dt { font-weight: 650; }
  dd { overflow-wrap: anywhere; }
`;

const Operation = styled.article`
  margin-block: 1rem;
  padding: 1rem;
  border: 1px solid var(--color-grey-300);
  border-radius: var(--border-radius-sm);
  h3 { font-size: 1.7rem; }
  section + section { border-top: 1px solid var(--color-grey-300); margin-top: .75rem; padding-top: .75rem; }
`;

const Comparison = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: .8rem;
  margin-block: .75rem;
  @media (max-width: 38rem) { grid-template-columns: 1fr; }
`;

const Value = styled.div`
  min-width: 0;
  padding: .7rem 1rem;
  border: 1px solid #fca5a5;
  border-radius: var(--border-radius-sm);
  background: #fef2f2;
  color: #7f1d1d;
  &[data-new] { background: #f0fdf4; color: #14532d; border-color: #86efac; }
  .dark-mode & { background: #451a1a; color: #fecaca; border-color: #b91c1c; }
  .dark-mode &[data-new] { background: #153522; color: #bbf7d0; border-color: #22c55e; }
  pre {
    margin-block: .4rem 0;
    max-height: 20rem;
    overflow: auto;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font: inherit;
  }
`;

const timeFormat = new Intl.DateTimeFormat("sr-Cyrl-RS", {
  dateStyle: "medium", timeStyle: "medium", timeZone: "Europe/Belgrade",
});

export function operationTime(utc) {
  const date = new Date(utc);
  if (Number.isNaN(date.getTime())) return "Време није доступно";
  const fraction = /\.(\d{6})Z$/.exec(utc)?.[1];
  return timeFormat.format(date) + (fraction ? "," + fraction : "");
}

export function HistoryContext({ event, item, commission }) {
  const tipd = event.kljuc.id_s_tipd;
  const original = item?.original;
  const { eventType, duration } = preparationItemValues(item, tipd, commission);
  const fields = [["Датум извештаја", reportDate(event.kljuc.datizv)], ["Тачка извештаја", "Т" + tipd]];
  if (tipd === 4) {
    fields.push(["Диспечерски центри", event.mrc]);
  } else if (original) {
    fields.push(
       ["Објекат", [original.ob_sif, original.nazob].filter(Boolean).join(" — ")],
       ["ТРАФО/ДВ СТРАНА", original.polje_trafo],
       ["Почетак", eventTime(original.vrepoc, tipd === 3)],
       ["Крај", eventTime(original.vrezav, tipd === 3)],
       ["Трајање", duration],
       ["Врста догађаја", eventType],
       tipd === 2
        ? ["Разлог", [original.grraz, original.razlog].filter(Boolean).join(" / ")]
        : ["Узрок", [original.gruzr1, original.uzrok1].filter(Boolean).join(" / ")],
    );
  }
  return <><strong>Тренутно стање{item ? " изабране ставке" : " догађаја"}</strong>
    <Context>{fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "—"}</dd></div>)}</Context>
  </>;
}

function useHistoryRead(scope, key, itemId, options) {
  return useQuery({
    queryKey: ["pgi", "mesecni", "priprema", scope.identity, scope.identityGeneration,
      "istorija", key, itemId, options],
    queryFn: ({ signal }) => getPreparationHistory(key, itemId, options, signal, scope),
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

function HistoryValue({ summary, value, after }) {
  const current = value ?? summary;
  let text;
  switch (current.stanje) {
    case "null": text = "Празно (NULL)"; break;
    case "empty": text = "Празан текст"; break;
    default:
      text = value ? (value.vrednost === " " ? "Један размак" : (value.naziv ?? value.vrednost))
        : current.duzina == null ? "Вредност је доступна за учитавање" : `Дужина у бази: ${current.duzina}`;
  }
  return <Value data-new={after ? "" : undefined}>
    <strong>{after ? "Нова вредност" : "Претходна вредност"}</strong>
    <pre tabIndex={value && current.stanje === "content" ? 0 : undefined}>{text}</pre>
  </Value>;
}

export function ValuePair({ change, values }) {
  return <Comparison>
    <HistoryValue summary={change.prethodno} value={values?.prethodno} />
    <HistoryValue summary={change.novo} value={values?.novo} after />
  </Comparison>;
}

function LoadedValues({ scope, eventKey, itemId, change }) {
  const query = useHistoryRead(scope, eventKey, itemId, { historyId: change.idIstorije });
  return <>
    <ValuePair change={change} values={query.data} />
    {query.isPending && <p role="status">Учитавање вредности…</p>}
    {query.isError && <HistoryError query={query} />}
  </>;
}

function HistoryError({ query }) {
  return <Row><p role="alert">{query.error?.status ? query.error.message : "Историја није могла да се учита."}</p>
    <Action type="button" size="small" variation="secondary" onClick={() => query.refetch()}>Покушај поново</Action>
  </Row>;
}

function HistoryChange({ scope, eventKey, itemId, change }) {
  const [expanded, setExpanded] = useState(false);
  const valueId = useId();
  const commission = change.komisijaPolja;
  const commissionName = preparationCommissionNames[Number(commission) - 1];
  return <section>
    <Row>
      <strong>{change.labela}{commission && ` · ${commissionName && commissionName !== "..." ? commissionName : "Комисија " + commission}`}</strong>
      {(change.prethodno.stanje === "content" || change.novo.stanje === "content") &&
        <Action type="button" size="small" variation="secondary" aria-expanded={expanded} aria-controls={valueId}
          onClick={() => setExpanded(value => !value)}>{expanded ? "Скупи вредности" : "Учитај пуне вредности"}</Action>}
    </Row>
    <div id={valueId}>{expanded
      ? <LoadedValues scope={scope} eventKey={eventKey} itemId={itemId} change={change} />
      : <ValuePair change={change} />}</div>
  </section>;
}

function HistoryPage({ scope, eventKey, itemId }) {
  const [cursors, setCursors] = useState([null]);
  const query = useHistoryRead(scope, eventKey, itemId, { cursor: cursors.at(-1) });
  const result = query.data;
  if (query.isPending) return <p role="status">Учитавање историје…</p>;
  if (query.isError) return <><HistoryError query={query} />{cursors.length > 1 &&
    <Action type="button" size="small" variation="secondary" onClick={() => setCursors(current => current.slice(0, -1))}>Претходна страница</Action>}</>;

  return <>
    {!result.operacije.length && <p role="status">Нема евидентираних веб измена за изабрани приказ.</p>}
    {result.operacije.map(operation => <Operation key={operation.idOperacije}>
      <h3><time dateTime={operation.vreme}>{operationTime(operation.vreme)}</time></h3>
      <p>{operation.korisnik ?? "Корисник није доступан"} · {operation.komisija.naziv ?? "Назив комисије није доступан"}
        {operation.komisija.sifra && ` (${operation.komisija.sifra})`} · {operation.izvor} · Измењених поља: {operation.izmene.length}</p>
      {operation.izmene.map(change => <HistoryChange key={change.idIstorije} scope={scope}
        eventKey={eventKey} itemId={itemId} change={change} />)}
    </Operation>)}
    {(cursors.length > 1 || result.sledeciKursor) && <Row role="group" aria-label="Странице историје">
      <Action type="button" size="small" variation="secondary" disabled={cursors.length === 1}
        onClick={() => setCursors(current => current.slice(0, -1))}>Претходна страница</Action>
      <span aria-live="polite">Страница {cursors.length}</span>
      <Action type="button" size="small" variation="secondary" disabled={!result.sledeciKursor}
        onClick={() => setCursors(current => [...current, result.sledeciKursor])}>Следећа страница</Action>
    </Row>}
  </>;
}

export function HistoryIcon() {
  return <HiOutlineClock aria-hidden="true" />;
}

export default function MonthlyPreparationHistory({ scope, event, item, commission, onClose }) {
  const [tab, setTab] = useState(0);
  const ref = useRef(null);
  const title = useId();
  const tabId = useId();
  const panelId = useId();
  const tabs = item ? ["Историја догађаја", "Историја ставке"] : ["Историја догађаја"];
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  function selectByKey(event) {
    const key = event.key;
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(key)) return;
    event.preventDefault();
    const next = key === "Home" ? 0 : key === "End" ? tabs.length - 1 :
      (tab + (key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    setTab(next);
    ref.current.querySelectorAll('[role="tab"]')[next].focus();
  }

  return <Window ref={ref} aria-labelledby={title} onCancel={event => { event.preventDefault(); onClose(); }}>
    <Row><h2 id={title}>Историја измена</h2>
      <Action autoFocus type="button" size="small" variation="secondary" onClick={onClose}>Затвори историју</Action>
    </Row>
    <HistoryContext event={event} item={item} commission={commission} />
    <p>Приказане су измене сачуване у веб апликацији. Директне измене у Oracle Forms-у нису обухваћене овом евиденцијом.</p>
    <Row role="tablist" aria-label="Обухват историје" onKeyDown={selectByKey}>
      {tabs.map((label, index) => <Action key={label} id={tabId + index} role="tab" type="button" size="small" variation="secondary"
        aria-selected={tab === index} aria-controls={panelId} tabIndex={tab === index ? 0 : -1}
        onClick={() => setTab(index)}>{label}</Action>)}
    </Row>
    <div id={panelId} role="tabpanel" aria-labelledby={tabId + tab} tabIndex={0}>
      <HistoryPage key={tab} scope={scope} eventKey={event.kljuc} itemId={tab === 1 ? item.id_pi_dd : null} />
    </div>
  </Window>;
}
