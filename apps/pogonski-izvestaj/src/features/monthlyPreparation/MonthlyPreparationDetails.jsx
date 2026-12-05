import styled from "styled-components";
import { describePreparationChoice } from "./MonthlyPreparationTable";

const Details = styled.section`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(20rem, max-content);
  align-items: start;
  gap: 1rem;

  @media (max-width: 760px) { grid-template-columns: 1fr; }
`;

const Panel = styled.div`
  display: grid;
  gap: .45rem;
  padding: .7rem .9rem;
  border: 1px solid var(--color-grey-200);
  border-radius: var(--border-radius-sm);
  background: var(--color-grey-0);
  font-size: 1.3rem;

  h3 { font-size: 1.35rem; }
`;

const Text = styled.p`
  max-height: 12rem;
  overflow-y: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

const Decision = styled.div`
  display: grid;
  grid-template-columns: 5rem 1fr;
  gap: .6rem;
  padding: .15rem .35rem;

  &[aria-current="true"] {
    background: var(--color-brand-100);
    font-weight: 600;
  }
`;

const commissionNames = { "1": "УП", "2": "ЗАМ", "3": "ВН", "4": "ДВ" };

export default function MonthlyPreparationDetails({ selected, commission, tipd }) {
  if (!selected) return null;
  const { event, item } = selected;

  return (
    <Details aria-label="Детаљи означеног догађаја">
      <Panel>
        <h3>{tipd === 4 ? "Опис Т4" : "Опис ставке"}</h3>
        <Text>{(tipd === 4 ? event.opist4 : item?.opis) ?? "—"}</Text>
        <h3>Текст догађаја</h3>
        <Text>{event.tekst ?? "—"}</Text>
      </Panel>
      <Panel>
        <h3>Одлуке комисија</h3>
        {event.izboriKomisija.map((choice, index) => {
          const code = String(index + 1);
          const active = code === commission.sifra;
          const name = active ? commission.naziv : (commissionNames[code] ?? code);
          return (
            <Decision key={code} aria-current={active ? "true" : undefined}>
              <span>{name}</span>
              <span>{choice === "0" || choice === "1" ? `${choice} — ` : ""}{describePreparationChoice(choice)}</span>
            </Decision>
          );
        })}
      </Panel>
    </Details>
  );
}
