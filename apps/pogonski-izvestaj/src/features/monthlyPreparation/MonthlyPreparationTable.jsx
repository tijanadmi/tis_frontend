import styled from "styled-components";
import { preparationFieldFocus } from "./preparationEditorStyles";
import { CorrectionEditor } from "./MonthlyPreparationDetails";
import { canEditPreparationField } from "./preparationEditRules";
import { describePreparationChoice, preparationCommissionNames, eventTime, preparationItemValues, reportDate } from "./preparationDisplay";

const ScrollArea = styled.div`
  max-width: 100%;
  flex: 1 1 0;
  min-height: 0;
  overflow: auto;
  scrollbar-gutter: stable;
  border: 1px solid var(--color-grey-200);
  border-radius: var(--border-radius-sm);
  background: var(--color-grey-0);
  :root:not(.dark-mode) & { border-color: #cbd5e1; }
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
  td:first-child select {
    width: 7rem;
    min-width: 7rem;
    box-sizing: border-box;
    border: 1px solid var(--color-grey-300);
    border-radius: 20px;
    ${preparationFieldFocus}
    font: inherit;
    color: var(--color-grey-800);
    background: var(--color-grey-0);
  }
  &[data-text-preview] {
    table-layout: fixed;
    min-width: 50rem;

    th:nth-child(1) { width: 8.5rem; }
    th:nth-child(2), th:nth-child(3) { width: 5rem; }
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

  :root:not(.dark-mode) & {
    th { background: #e2e8f0; box-shadow: inset 0 -1px #cbd5e1; }
    tbody tr { background: #f3f4f6; }
    tbody tr:nth-child(even) { background: #f8fafc; }
    tbody tr:hover { background: #eff6ff; }
    tbody tr[aria-current="true"], tbody tr[aria-current="true"]:hover { background: #dbeafe; }
    tr[data-group-start]:not(:first-child) > td { border-top-color: #cbd5e1; }
  }
`;

const Stack = styled.span`
  display: grid;
  gap: .15rem;

  & > span + span { color: var(--color-grey-600); }
  & > .commission-duration { color: var(--color-grey-700); font-weight: 700; }
`;

function Stacked({ top, bottom, commissionDuration = false }) {
  return (
    <Stack>
      <span>{top ?? "—"}</span>
      {bottom != null && <span className={commissionDuration ? "commission-duration" : undefined}>{bottom}</span>}
    </Stack>
  );
}

export default function MonthlyPreparationTable({ groups, tipd, commission, selected, onSelect, showEditors, canEdit, onEdit, lov }) {
  const { showCommissionType, showCommissionDuration } = preparationItemValues(null, tipd, commission.sifra);
  const choiceIndex = Number(commission.sifra) - 1;
  const commissionName = preparationCommissionNames[choiceIndex];

  function choiceCell(event, item) {
    const value = event.izboriKomisija[choiceIndex];
    const editable = showEditors && selected?.event === event && selected?.item === item &&
      canEditPreparationField(commission.sifra, tipd, "event", "izborKomisije");
    return <td title={describePreparationChoice(value)}>
      {editable ? (
  <select
    aria-label="Избор активне комисије"
    disabled={!canEdit}
    value={value === "0" || value === "1" ? value : ""}
    onClick={(e) => e.stopPropagation()}
    onKeyDown={(e) => e.stopPropagation()}
    onChange={(e) =>
      onEdit(event, null, "izborKomisije", e.target.value || null)
    }
  >
    <option value="">Празно</option>
    <option value="0">0</option>
    <option value="1">1</option>
  </select>
) : (value === " " ? "" : value ?? "")}
      {event.draftFields?.includes("izborKomisije") && <span aria-label="Локална измена"> ●</span>}
    </td>;
  }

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
            const rowNumber = <>{event.rbr}{event.hasDraftChanges && <span aria-label="Локално измењен догађај"> ●</span>}</>;
            if (tipd === 4) {
              return (
                <tr key={JSON.stringify(event.kljuc)} {...rowProps(event, null, true)}>
                  {choiceCell(event, null)}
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
              const { eventType, originalType, duration } = preparationItemValues(item, tipd, commission.sifra);
              const selectedForEdit = showEditors && selected?.event === event && selected?.item === item;
              const correction = item.korekcijePoKomisiji?.[commission.sifra];
              const editor = (field, value, originalValue) =>
                selectedForEdit && canEditPreparationField(commission.sifra, tipd, "item", field)
                  ? <CorrectionEditor disabled={!canEdit} field={field} correction={value} original={originalValue}
                      changed={item.draftFields?.includes(field)} tipd={tipd}
                      lov={lov} onChange={(next) => onEdit(event, item.id_pi_dd, field, next)} />
                  : null;
              return (
                <tr key={item.id_pi_dd} {...rowProps(event, item, index === 0)}>
                  {choiceCell(event, item)}
                  <td>{index === 0 ? rowNumber : ""}</td>
                  <td>{event.kljuc.id1}</td>
                  <td>{item.id2 ?? ""}</td>
                  <td>{reportDate(event.kljuc.datizv)}</td>
                  <td><Stacked top={eventTime(original.vrepoc, tipd === 3)} bottom={eventTime(original.vrezav, tipd === 3)} /></td>
                  <td>{editor("trajanje", correction?.trajanje, original.trajanje) ?? (showCommissionDuration
                    ? <Stacked top={original.trajanje} bottom={duration ?? "—"} commissionDuration />
                    : (original.trajanje ?? "—"))}</td>
                  <td className="wrap"><Stacked top={original.ob_sif} bottom={original.nazob} /></td>
                  <td className="wrap transformer-side">{original.polje_trafo ?? "—"}</td>
                  <td className="wrap">{editor("vrstaDogadjaja", correction?.id_s_vrpd, originalType) ?? <Stacked top={eventType} />}
                    {tipd !== 2 && original.vrem_usl != null && <div>{original.vrem_usl}</div>}</td>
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
