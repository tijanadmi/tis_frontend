import styled from "styled-components";
import { eventTime, preparationItemValues, reportDate } from "./preparationDisplay";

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
    th:nth-child(5) { width: 26%; }
  }
  th.report-date { width: 120px; }
  th.event-time { width: 100px; }
  th.event-time.full { width: 170px; }
  th.duration { width: 78px; }
  th.transformer-side { width: 15%; }
  td.wrap.transformer-side { min-width: 9rem; }
  td.preview {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  td.wrap { white-space: normal; min-width: 11rem; overflow-wrap: anywhere; }
  tr[data-group-start]:not(:first-child) > td { border-top: 1px solid var(--color-grey-300); }
  tbody tr { cursor: pointer; }
  tbody tr[data-draft] > td:first-child { box-shadow: inset 3px 0 var(--color-brand-600); }
  tbody tr:hover { background: var(--color-grey-100); }
  tbody tr[aria-current="true"], tbody tr[aria-current="true"]:hover {
    background: #e0e7ff;
    color: #1f2937;
  }
  tbody tr[aria-current="true"] td span { color: inherit; }
`;

const Stack = styled.span`
  display: grid;
  gap: .15rem;

  & > span + span { color: var(--color-grey-600); }
  & > .commission-duration { color: var(--color-grey-700); font-weight: 700; }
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

function Stacked({ top, bottom, commissionDuration = false }) {
  return (
    <Stack>
      <span>{top ?? "—"}</span>
      {bottom != null && <span className={commissionDuration ? "commission-duration" : undefined}>{bottom}</span>}
    </Stack>
  );
}

export default function MonthlyPreparationTable({ groups, tipd, commission, selected, onSelect }) {
  const { showCommissionType, showCommissionDuration } = preparationItemValues(null, tipd, commission.sifra);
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
      "data-draft": (first && event.hasDraftChanges) || item?.draftFields?.length ? "" : undefined,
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
            <th scope="col" className="report-date">Датум извештаја</th>
            {tipd === 4 ? <><th scope="col">Диспечерски центри</th><th scope="col">Текст</th></> : <>
              <th scope="col" className={tipd === 3 ? "event-time full" : "event-time"}>Почетак / крај</th>
              <th scope="col" className="duration">Трајање{showCommissionDuration && <> /<br />{commissionName}</>}{tipd !== 1 && <><br />{tipd === 3 ? "DD:HH" : "HH:MM"}</>}</th>
              <th scope="col">Објекат</th>
              <th scope="col" className="transformer-side">ТРАФО/ДВ СТРАНА</th>
              <th scope="col">Врста догађаја{showCommissionType && <> ({commissionName})</>}
                {tipd !== 2 && <> /<br />временски услови</>}
              </th>
              <th scope="col">{tipd === 2 ? "Група разлога / разлог" : "Група узрока / узрок"}</th>
            </>}
          </tr>
        </thead>
        <tbody>
          {groups.map((event) => {
            const choice = event.izboriKomisija[choiceIndex];
            const choiceCell = <td title={describePreparationChoice(choice)}>{choice === " " ? "" : (choice ?? "")}
              {event.draftFields?.includes("izborKomisije") && <span aria-label="Локално измењен избор"> ●</span>}
            </td>;
            const rowNumber = <>{event.rbr}{event.hasDraftChanges && <span aria-label="Локално измењен догађај"> ●</span>}</>;
            if (tipd === 4) {
              return (
                <tr key={JSON.stringify(event.kljuc)} {...rowProps(event, null, true)}>
                  {choiceCell}
                  <td>{rowNumber}</td>
                  <td>{event.kljuc.id1}</td>
                  <td>{reportDate(event.kljuc.datizv)}</td>
                  <td className="preview" title={event.mrc ?? undefined}>{event.mrc ?? "—"}</td>
                  <td className="preview">{event.tekst ?? "—"}</td>
                </tr>
              );
            }
            return event.stavke.map((item, index) => {
              const original = item.original;
              const { eventType, duration } = preparationItemValues(item, tipd, commission.sifra);
              return (
                <tr key={item.id_pi_dd} {...rowProps(event, item, index === 0)}>
                  {choiceCell}
                  <td>{index === 0 ? rowNumber : ""}</td>
                  <td>{event.kljuc.id1}</td>
                  <td>{item.id2 ?? ""}</td>
                  <td>{reportDate(event.kljuc.datizv)}</td>
                  <td><Stacked top={eventTime(original.vrepoc, tipd === 3)} bottom={eventTime(original.vrezav, tipd === 3)} /></td>
                  <td>{showCommissionDuration
                    ? <Stacked top={original.trajanje} bottom={duration ?? "—"} commissionDuration />
                    : (original.trajanje ?? "—")}</td>
                  <td className="wrap"><Stacked top={original.ob_sif} bottom={original.nazob} /></td>
                  <td className="wrap transformer-side">{original.polje_trafo ?? "—"}</td>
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
