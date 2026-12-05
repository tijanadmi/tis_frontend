import styled from "styled-components";

const ScrollArea = styled.div`
  max-width: 100%;
  max-height: 65dvh;
  min-height: 0;
  overflow: auto;
  border: 1px solid var(--color-grey-200);
  border-radius: var(--border-radius-sm);
  background: var(--color-grey-0);

  @media (min-width: 900px) and (min-height: 650px) {
    flex: 1 1 0;
    max-height: none;
  }
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 1.25rem;
  line-height: 1.25;

  th, td {
    padding: .35rem .55rem;
    border-bottom: 1px solid var(--color-grey-100);
    text-align: left;
    vertical-align: top;
  }

  th {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--color-grey-50);
    color: var(--color-grey-700);
    font-weight: 600;
    white-space: nowrap;
  }

  td { white-space: nowrap; }
  td.wrap { white-space: normal; min-width: 11rem; overflow-wrap: anywhere; }
  tr[data-group-start] > td { border-top: 1px solid var(--color-grey-300); }
  tbody tr { cursor: pointer; }
  tbody tr:hover { background: var(--color-grey-100); }
  tbody tr[aria-current="true"] { background: var(--color-brand-100); }
`;

const Stack = styled.span`
  display: grid;
  gap: .15rem;

  & > span + span { color: var(--color-grey-600); }
`;

export const preparationCommissionNames = ["UP", "ZAM", "VN", "DV", "TSU", "TK", "...", "AUT"];

const choiceDescriptions = {
  "1": "Изабран",
  "0": "Разматран, није изабран",
  " ": "Није разматран",
};

export function describePreparationChoice(choice) {
  return choice == null ? "Није разматран" : (choiceDescriptions[choice] ?? "Непозната вредност");
}

function Stacked({ top, bottom }) {
  return (
    <Stack>
      <span>{top ?? "—"}</span>
      {bottom != null && <span>{bottom}</span>}
    </Stack>
  );
}

function reportDate(value) {
  if (!value) return null;
  const [year, month, day] = value.slice(0, 10).split("-");
  return `${day}.${month}.${year}.`;
}

function eventTime(value, fullDate) {
  if (!value) return null;
  const time = value.slice(11, 16);
  return fullDate ? `${reportDate(value)} ${time}` : time;
}

export default function MonthlyPreparationTable({ groups, tipd, commission, selected, onSelect }) {
  const effectiveType = tipd === 1 && ["2", "3", "4"].includes(commission.sifra);
  const effectiveDuration = effectiveType && commission.sifra !== "2";
  const choiceIndex = Number(commission.sifra) - 1;
  const commissionName = preparationCommissionNames[choiceIndex];

  function rowProps(event, item, first) {
    const isCurrent = selected?.event === event && selected?.item === item;
    function select() {
      onSelect(event, item);
    }
    return {
      "aria-current": isCurrent ? "true" : undefined,
      "data-group-start": first ? "" : undefined,
      tabIndex: 0,
      onClick: select,
      onKeyDown: (keyboardEvent) => {
        if (keyboardEvent.key === "Enter" || keyboardEvent.key === " ") {
          keyboardEvent.preventDefault();
          select();
        }
      },
    };
  }

  return (
    <ScrollArea tabIndex={0} role="region" aria-label="Табела догађаја">
      <Table aria-label={`Подаци за тачку Т${tipd}`}>
        <thead>
          <tr>
            <th scope="col">Избор</th>
            <th scope="col">РБР</th>
            <th scope="col">ID1</th>
            {tipd !== 4 && <th scope="col">ID2</th>}
            <th scope="col">Датум извештаја</th>
            {tipd === 4 ? <th scope="col">МРЦ</th> : <>
              <th scope="col">Почетак / крај</th>
              <th scope="col">Трајање{effectiveDuration && <> ({commissionName})</>}</th>
              <th scope="col">Објекат</th>
              {tipd === 1 && <>
                <th scope="col">ТРАФО/ДВ СТРАНА</th>
                <th scope="col">Врста догађаја{effectiveType && <> ({commissionName})</>} /<br />временски услови</th>
                <th scope="col">Група узрока / узрок</th>
              </>}
              {tipd === 2 && <>
                <th scope="col">Врста операције</th>
                <th scope="col">Група разлога / разлог</th>
              </>}
              {tipd === 3 && <th scope="col">Група узрока / узрок</th>}
            </>}
          </tr>
        </thead>
        <tbody>
          {groups.map((event) => {
            const choice = event.izboriKomisija[choiceIndex];
            const choiceCell = <td title={describePreparationChoice(choice)}>{choice === " " ? "" : (choice ?? "")}</td>;
            if (tipd === 4) {
              return (
                <tr key={JSON.stringify(event.kljuc)} {...rowProps(event, null, true)}>
                  {choiceCell}
                  <td>{event.rbr}</td>
                  <td>{event.kljuc.id1}</td>
                  <td>{reportDate(event.kljuc.datizv)}</td>
                  <td>{event.mrc ?? "—"}</td>
                </tr>
              );
            }
            return event.stavke.map((item, index) => {
              const original = item.original;
              const values = effectiveType ? item.korekcijePoKomisiji?.[commission.sifra] : undefined;
              const eventType = values?.nazvrpd ?? values?.id_s_vrpd ?? original.nazvrpd;
              const duration = (effectiveDuration ? values?.trajanje : undefined) ?? original.trajanje;
              return (
                <tr key={item.id_pi_dd} {...rowProps(event, item, index === 0)}>
                  {choiceCell}
                  <td>{index === 0 ? event.rbr : ""}</td>
                  <td>{event.kljuc.id1}</td>
                  <td>{item.id2 ?? (tipd === 1 ? "" : "—")}</td>
                  <td>{reportDate(event.kljuc.datizv)}</td>
                  <td><Stacked top={eventTime(original.vrepoc, tipd === 3)} bottom={eventTime(original.vrezav, tipd === 3)} /></td>
                  <td>{duration ?? "—"}</td>
                  <td className="wrap"><Stacked top={original.ob_sif} bottom={original.nazob} /></td>
                  {tipd === 1 && <>
                    <td className="wrap">{original.polje_trafo ?? "—"}</td>
                    <td className="wrap"><Stacked top={eventType} bottom={original.vrem_usl} /></td>
                    <td className="wrap">
                      <Stacked top={original.gruzr1} bottom={original.uzrok1} />
                      {(original.gruzr2 != null || original.uzrok2 != null) &&
                        <Stacked top={original.gruzr2} bottom={original.uzrok2} />}
                    </td>
                  </>}
                  {tipd === 2 && <>
                    <td>{original.vropr ?? "—"}</td>
                    <td><Stacked top={original.grraz} bottom={original.razlog} /></td>
                  </>}
                  {tipd === 3 && <td><Stacked top={original.gruzr1} bottom={original.uzrok1} /></td>}
                </tr>
              );
            });
          })}
        </tbody>
      </Table>
    </ScrollArea>
  );
}
