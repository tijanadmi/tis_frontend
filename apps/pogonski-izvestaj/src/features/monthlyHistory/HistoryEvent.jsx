import { useState } from "react";
import styled from "styled-components";
import { ValuePair, operationTime } from "../monthlyPreparation/MonthlyPreparationHistory";
import { reportDate } from "../monthlyPreparation/preparationDisplay";
import { monthlyReportCommissions } from "../../services/monthlyReportCommission";
import { detailParams, displayValue, itemDescription, itemLabel } from "./report";
import { useHistory } from "./useHistory";

const Card = styled.article`
  margin-bottom: 1rem;
  background: var(--color-grey-0);
  border: 1px solid var(--color-grey-300);
  border-radius: 6px;
  padding: .8rem 1rem;
  overflow-wrap: anywhere;
  h3 { font-size: 1.45rem; }
  ul { list-style: none; margin: .4rem 0; }
  li { padding: .25rem 0; }
  details { margin-top: .6rem; border-top: 1px solid var(--color-grey-200); }
  summary { cursor: pointer; padding: .6rem 0; font-weight: 600; }
  summary:hover { text-decoration: underline; }
  section { padding: .35rem 0; }
  button { margin-left: .6rem; }
`;

function commission(id) {
  const label = monthlyReportCommissions[id];
  return label && label !== "..." ? label : `Комисија ${id}`;
}

function Pair({ change, data = change }) {
  return <ValuePair change={change} values={{
    prethodno: displayValue(data.prethodno), novo: displayValue(data.novo),
  }} />;
}

function FullValues({ change, params }) {
  const query = useHistory(params);
  return <>
    {query.isPending && <span role="status"> Учитавање…</span>}
    {query.isError && <span role="alert"> Пуне вредности нису доступне.
      <button type="button" onClick={() => query.refetch()}>Покушај поново</button>
    </span>}
    <Pair change={change} data={query.data} />
  </>;
}

function Change({ filters, eventKey, change, item }) {
  const [load, setLoad] = useState(false);
  const more = !change.prethodno.ucitano || !change.novo.ucitano;
  return <section>
    <strong>{change.obuhvat === "stavka" ? item : "Догађај"} · {change.labela}</strong>
    {change.komisijaPolja && ` · ${commission(change.komisijaPolja)}`}
    {more && <button type="button" aria-expanded={load} onClick={() => setLoad(!load)}>
      {load ? "Скупи вредности" : "Учитај пуне вредности"}
    </button>}
    {load ? <FullValues change={change} params={detailParams(filters, eventKey, change)} /> : <Pair change={change} />}
  </section>;
}

export default function HistoryEvent({ event, filters }) {
  const { kljuc, zaglavlje, stavke, operacije } = event;
  const labels = new Map(stavke.map(item => [
    item.idPiDd, item.id2 == null ? `Ставка · ${itemDescription(item)}` : itemLabel(item),
  ]));
  return <Card>
    <h3>{reportDate(kljuc.datizv)} · Догађај {kljuc.id1}
      {kljuc.datizv.slice(11) !== "00:00:00" && ` · ${kljuc.datizv.slice(11)}`}
      {zaglavlje.mrc && ` · ${zaglavlje.mrc}`}
    </h3>
    {zaglavlje.izabraneKomisije && <p>Изабране комисије · {zaglavlje.izabraneKomisije.map(commission).join(", ") || "—"}</p>}
    {!!stavke.length && <ul>{stavke.map(item => <li key={item.idPiDd}>
      <strong>{itemLabel(item)}</strong> · {itemDescription(item)}
    </li>)}</ul>}
    {!operacije.length && <p>Нема евидентираних WEB измена</p>}
    {operacije.map(op => <details key={op.idOperacije} open>
      <summary><time dateTime={op.vreme}>{operationTime(op.vreme)}</time> · {op.korisnik || "Непознат корисник"} · {op.komisija?.naziv || op.komisija?.sifra || "Непозната комисија"} · Измена: {op.izmene.length}</summary>
      {op.izmene.map(change => <Change key={JSON.stringify([change.obuhvat, change.idPiDd, change.idIstorije])}
        change={change} filters={filters} eventKey={kljuc} item={labels.get(change.idPiDd) ?? "Ставка"} />)}
    </details>)}
  </Card>;
}
