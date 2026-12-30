import { monthlyReportCommission } from "../../services/monthlyReportCommission.js";

export function historyFilters(params, period) {
  const tipd = params.get("tipd");
  return { ...period, komisija: monthlyReportCommission(params.get("komisija")),
    tipd: /^[1-4]$/.test(tipd) ? tipd : "0" };
}

export function groupEvents(events) {
  return [1, 2, 3, 4].map(point => ({
    point, events: events.filter(event => event.kljuc.tipd === point),
  })).filter(group => group.events.length);
}

export function detailParams(filters, key, change) {
  return { ...filters, eventTipd: key.tipd, datizv: key.datizv, id1: key.id1,
    obuhvat: change.obuhvat, idIstorije: change.idIstorije,
    ...(change.obuhvat === "stavka" ? { idPiDd: change.idPiDd } : {}) };
}

export function historyKey(scope, params) {
  return ["pgi", "mesecni", "priprema", scope.identity, scope.identityGeneration, "zbirnaIstorija", params];
}

export function itemLabel(item) {
  return item.id2 == null || item.id2 === "" ? "Ставка" : `Ставка ${item.id2}`;
}

export function itemDescription(item) {
  return [item.objekat, `${item.pocetak || "—"} – ${item.kraj || "—"}`, item.vrstaDogadjaja]
    .filter(Boolean).join(" · ");
}

export function displayValue(value) {
  if (!value || value.ucitano === false) return undefined;
  if (/^ {2,}$/.test(value.vrednost)) return { ...value, naziv: `Размаци (${value.vrednost.length})` };
  return value;
}
