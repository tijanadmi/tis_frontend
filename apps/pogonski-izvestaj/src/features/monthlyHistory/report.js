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

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Belgrade", hourCycle: "h23",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
});

export function changeTime(utc) {
  const date = new Date(utc);
  if (!Number.isFinite(date.getTime())) return "—";
  const p = Object.fromEntries(clock.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${p.day}.${p.month}.${p.year} ${p.hour}:${p.minute}:${p.second}`;
}

export function changesByTarget(operations) {
  const targets = new Map();
  for (const op of operations) {
    for (const change of op.izmene) {
      const key = change.obuhvat === "stavka" ? change.idPiDd : null;
      if (!targets.has(key)) targets.set(key, []);
      targets.get(key).push({ op, change });
    }
  }
  return targets;
}

export function reportRow(event, item, number) {
  const { kljuc, zaglavlje } = event;
  const datizv = kljuc.datizv.slice(0, 10).split("-").reverse().join(".");
  return { ...item?.red, id: number, id1: kljuc.id1, id2: item?.id2, datizv, mrc: zaglavlje.mrc };
}

export function nextOffsets(offsets, events) {
  const next = { ...offsets };
  for (const { kljuc, stavke } of events) {
    next[kljuc.tipd] = (next[kljuc.tipd] ?? 0) + (kljuc.tipd === 4 ? 1 : stavke.length);
  }
  return next;
}

export function displayValue(value) {
  if (!value || value.ucitano === false) return undefined;
  if (/^ {2,}$/.test(value.vrednost)) return { ...value, naziv: `Размаци (${value.vrednost.length})` };
  return value;
}
