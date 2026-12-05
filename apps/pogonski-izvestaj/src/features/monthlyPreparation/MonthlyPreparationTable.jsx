import styled from "styled-components";

const ScrollArea = styled.div`
  max-width: 100%;
  flex: 1 1 0;
  min-height: 0;
  overflow: auto;
  border: 1px solid var(--color-grey-200);
  border-radius: var(--border-radius-sm);
  background: var(--color-grey-0);

`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 1.25rem;
  line-height: 1.25;

  th, td {
    padding: .35rem .55rem;
    text-align: left;
    vertical-align: top;
  }

  th {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--color-grey-100);
    box-shadow: inset 0 -1px var(--color-grey-200);
    color: var(--color-grey-700);
    font-weight: 600;
    white-space: nowrap;
  }

  td { white-space: nowrap; }
  &[data-text-preview] {
    table-layout: fixed;
    min-width: 50rem;

    th:nth-child(1), th:nth-child(2), th:nth-child(3) { width: 5rem; }
    th:nth-child(4) { width: 13rem; }
    th:nth-child(5) { width: 26%; }
  }
  td.preview {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  td.wrap { white-space: normal; min-width: 11rem; overflow-wrap: anywhere; }
  tr[data-group-start]:not(:first-child) > td { border-top: 1px solid var(--color-grey-300); }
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
  const time = value.slice(11, fullDate ? 19 : 16);
  return fullDate ? `${reportDate(value)} ${time}` : time;
}

export default function MonthlyPreparationTable({ groups, tipd, commission, selected, onSelect }) {
  const effectiveType = tipd !== 4 && ["2", "3", "4"].includes(commission.sifra);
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
      <Table data-text-preview={tipd === 4 ? "" : undefined} aria-label={`Подаци за тачку Т${tipd}`}>
        <thead>
          <tr>
            <th scope="col">Избор</th>
            <th scope="col">РБР</th>
            <th scope="col">ID1</th>
            {tipd !== 4 && <th scope="col">ID2</th>}
            <th scope="col">Датум извештаја</th>
            {tipd === 4 ? <><th scope="col">Диспечерски центри</th><th scope="col">Текст</th></> : <>
              <th scope="col">Почетак / крај</th>
              <th scope="col">Трајање{effectiveDuration && <> ({commissionName})</>}{tipd !== 1 && <><br />{tipd === 3 ? "DD:HH" : "HH:MM"}</>}</th>
              <th scope="col">Објекат</th>
              <th scope="col">ТРАФО/ДВ СТРАНА</th>
              <th scope="col">Врста догађаја{effectiveType && <> ({commissionName})</>}
                {tipd !== 2 && <> /<br />временски услови</>}
              </th>
              <th scope="col">{tipd === 2 ? "Група разлога / разлог" : "Група узрока / узрок"}</th>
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
                  <td className="preview" title={event.mrc ?? undefined}>{event.mrc ?? "—"}</td>
                  <td className="preview">{event.tekst ?? "—"}</td>
                </tr>
              );
            }
            return event.stavke.map((item, index) => {
              const original = item.original;
              const values = effectiveType ? item.korekcijePoKomisiji?.[commission.sifra] : undefined;
              const originalType = tipd === 2 ? (original.nazvrpd ?? original.skr_vrpd) : original.nazvrpd;
              const eventType = values?.nazvrpd ?? values?.id_s_vrpd ?? originalType;
              const duration = (effectiveDuration ? values?.trajanje : undefined) ?? original.trajanje;
              return (
                <tr key={item.id_pi_dd} {...rowProps(event, item, index === 0)}>
                  {choiceCell}
                  <td>{index === 0 ? event.rbr : ""}</td>
                  <td>{event.kljuc.id1}</td>
                  <td>{item.id2 ?? ""}</td>
                  <td>{reportDate(event.kljuc.datizv)}</td>
                  <td><Stacked top={eventTime(original.vrepoc, tipd === 3)} bottom={eventTime(original.vrezav, tipd === 3)} /></td>
                  <td>{duration ?? "—"}</td>
                  <td className="wrap"><Stacked top={original.ob_sif} bottom={original.nazob} /></td>
                  <td className="wrap">{original.polje_trafo ?? "—"}</td>
                  <td className="wrap"><Stacked top={eventType} bottom={tipd === 2 ? null : original.vrem_usl} /></td>
                  {tipd === 2 ? (
                    <td className="wrap"><Stacked top={original.grraz} bottom={original.razlog} /></td>
                  ) : (
                    <td className="wrap">
                      <Stacked top={original.gruzr1} bottom={original.uzrok1} />
                      {tipd === 1 && (original.gruzr2 != null || original.uzrok2 != null) &&
                        <Stacked top={original.gruzr2} bottom={original.uzrok2} />}
                    </td>
                  )}
                </tr>
              );
            });
          })}
        </tbody>
      </Table>
    </ScrollArea>
  );
}
