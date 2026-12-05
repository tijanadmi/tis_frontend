import styled from "styled-components";
import { describePreparationChoice, preparationCommissionNames } from "./MonthlyPreparationTable";

const Decisions = styled.div`
  display: flex;
  flex-shrink: 0;
  gap: .3rem;
  overflow-x: auto;
`;

const Decision = styled.div`
  flex: 1 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: .5rem;
  padding: .35rem .65rem;
  border: 1px solid var(--color-grey-200);
  border-radius: var(--border-radius-sm);
  background: var(--color-grey-0);
  font-size: 1.25rem;
  > span:first-child { font-weight: 600; }

  &[aria-current="true"] {
    background: #e0e7ff;
    color: #1f2937;
    border-color: var(--color-brand-600);
    font-weight: 600;
    & > span:last-child { border-bottom-color: #667085; }
  }
`;

const Value = styled.span`
  min-width: 1.4rem;
  border-bottom: 1px solid var(--color-grey-300);
  text-align: center;
`;

const Details = styled.section`
  display: grid;
  min-height: 0;
  overflow: auto;
  align-content: start;
  gap: .35rem;
`;

const Panel = styled.div`
  padding: 5px;
  border: 1px solid var(--color-grey-200);
  border-radius: var(--border-radius-sm);
  background: var(--color-grey-0);
  font-size: 1.25rem;

  h3 { font-size: 1.2rem; line-height: 1.15; }
`;

const Text = styled.p`
  line-height: 1.25;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

export function MonthlyPreparationCommissionDecisions({ event, commission }) {
  return (
    <Decisions role="group" aria-label="Одлуке комисија за означени догађај">
      {preparationCommissionNames.map((name, index) => {
        const code = String(index + 1);
        const active = code === commission.sifra;
        const choice = event?.izboriKomisija[index];
        const description = event ? describePreparationChoice(choice) : "Нема означеног догађаја";
        return (
          <Decision key={code} aria-current={active ? "true" : undefined}
            title={`Комисија ${name}: ${description}. 1 — изабран; 0 — разматран, није изабран; празно — није разматран.`}>
            <span>{name}</span>
            <Value aria-label={description}>{choice === "0" || choice === "1" ? choice : "\u00a0"}</Value>
          </Decision>
        );
      })}
    </Decisions>
  );
}

export default function MonthlyPreparationDetails({ selected, commission, tipd }) {
  if (!selected) return null;
  const { event, item } = selected;
  const showNote = item && ["2", "3", "4"].includes(commission.sifra);

  return (
    <Details tabIndex={0} aria-label="Детаљи означеног догађаја">
      {showNote && <Panel>
        <h3>Напомена ({preparationCommissionNames[Number(commission.sifra) - 1]})</h3>
        <Text>{item.korekcijePoKomisiji?.[commission.sifra]?.napomena ?? "—"}</Text>
      </Panel>}
      <Panel>
        <h3>{tipd === 4 ? "Опис" : "Опис ставке"}</h3>
        <Text>{(tipd === 4 ? event.opist4 : item?.opis) ?? "—"}</Text>
      </Panel>
      <Panel>
        <h3>Текст догађаја</h3>
        <Text>{event.tekst ?? "—"}</Text>
      </Panel>
    </Details>
  );
}
