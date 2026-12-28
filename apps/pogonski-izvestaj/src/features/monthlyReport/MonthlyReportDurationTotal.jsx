import styled from "styled-components";
import { reportDurationText } from "./reportValues";

const Summary = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.6rem 1.2rem;
  padding: 0.8rem 1.2rem;
  background: var(--color-grey-50);
  border: 1px solid var(--color-grey-200);
  border-radius: var(--border-radius-md);
  font-size: 1.4rem;
`;

export default function MonthlyReportDurationTotal({ total }) {
  if (!total) return <Summary role="status">Укупно трајање није доступно.</Summary>;
  const incomplete = total.total_state === "INCOMPLETE";
  return (
    <Summary role="status" data-duration-state={total.total_state}>
      <strong>Укупно трајање ставки ({total.unit === "HOURS" ? "DD:HH" : "HH:MM"})</strong>
      {total.total_state === "EMPTY" ? <span>Нема ставки</span> :
        total.total_state === "COMPLETE" ? <strong>{reportDurationText(total.complete_total, total.unit)}</strong> :
        incomplete ? <>
          <strong>Непотпун збир</strong>
          <span>Познати међузбир: {reportDurationText(total.known_subtotal, total.unit)}</span>
          <span>Недостаје: {total.null_rows}; неисправно: {total.invalid_rows}</span>
        </> : <span>Није доступно</span>}
      <span>Ставке: {total.physical_rows}</span>
    </Summary>
  );
}