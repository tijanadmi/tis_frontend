import styled from "styled-components";

const ScrollArea = styled.div`
  max-width: 100%;
  overflow-x: auto;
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
    border-bottom: 1px solid var(--color-grey-100);
    text-align: left;
    vertical-align: top;
  }

  th {
    background: var(--color-grey-50);
    color: var(--color-grey-700);
    font-weight: 600;
    white-space: nowrap;
  }

  td { white-space: nowrap; }
  td.wrap { white-space: normal; min-width: 12rem; }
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

const commissionColumns = {
  "2": { name: "ЗАМ", duration: false },
  "3": { name: "ВНО", duration: true },
  "4": { name: "ДВ", duration: true },
};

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
  const columns = tipd === 1 ? commissionColumns[commission.sifra] : undefined;
  const choiceIndex = Number(commission.sifra) - 1;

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
    <ScrollArea>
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
              <th scope="col">Трајање</th>
              <th scope="col">Објекат</th>
              {tipd === 1 && <>
                <th scope="col">ТРАФО/ДВ СТРАНА</th>
                <th scope="col">Напон</th>
                <th scope="col">Поље</th>
                <th scope="col">Врста догађаја /<br />временски услови</th>
                <th scope="col">Група узрока / узрок</th>
                <th scope="col">Снага</th>
              </>}
              {tipd === 2 && <>
                <th scope="col">Врста операције</th>
                <th scope="col">Група разлога / разлог</th>
              </>}
              {tipd === 3 && <th scope="col">Група узрока / узрок</th>}
              {columns && <>
                <th scope="col">Врста догађаја {columns.name}</th>
                {columns.duration && <th scope="col">Трајање {columns.name}</th>}
                <th scope="col">Напомена {columns.name}</th>
              </>}
            </>}
          </tr>
        </thead>
        <tbody>
          {groups.map((event) => {
            const choice = event.izboriKomisija[choiceIndex];
            const choiceCell = <td title={describePreparationChoice(choice)}>{choice === " " ? "—" : (choice ?? "—")}</td>;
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
              const values = item.korekcijePoKomisiji?.[commission.sifra];
              return (
                <tr key={item.id_pi_dd} {...rowProps(event, item, index === 0)}>
                  {choiceCell}
                  <td>{index === 0 ? event.rbr : ""}</td>
                  <td>{event.kljuc.id1}</td>
                  <td>{item.id2 ?? "—"}</td>
                  <td>{reportDate(event.kljuc.datizv)}</td>
                  <td><Stacked top={eventTime(original.vrepoc, tipd === 3)} bottom={eventTime(original.vrezav, tipd === 3)} /></td>
                  <td>{original.trajanje ?? "—"}</td>
                  <td><Stacked top={original.ob_sif} bottom={original.nazob} /></td>
                  {tipd === 1 && <>
                    <td>{original.polje_trafo ?? "—"}</td>
                    <td>{original.napon ?? "—"}</td>
                    <td>{original.polje ?? "—"}</td>
                    <td><Stacked top={original.nazvrpd} bottom={original.vrem_usl} /></td>
                    <td>
                      <Stacked top={original.gruzr1} bottom={original.uzrok1} />
                      {(original.gruzr2 != null || original.uzrok2 != null) &&
                        <Stacked top={original.gruzr2} bottom={original.uzrok2} />}
                    </td>
                    <td>{original.snaga ?? "—"}</td>
                  </>}
                  {tipd === 2 && <>
                    <td>{original.vropr ?? "—"}</td>
                    <td><Stacked top={original.grraz} bottom={original.razlog} /></td>
                  </>}
                  {tipd === 3 && <td><Stacked top={original.gruzr1} bottom={original.uzrok1} /></td>}
                  {columns && <>
                    <td>{values?.nazvrpd ?? values?.id_s_vrpd ?? "—"}</td>
                    {columns.duration && <td>{values?.trajanje ?? "—"}</td>}
                    <td className="wrap">{values?.napomena ?? "—"}</td>
                  </>}
                </tr>
              );
            });
          })}
        </tbody>
      </Table>
    </ScrollArea>
  );
}
