import { Link, useSearchParams } from "react-router-dom";
import { HiArrowLeft } from "react-icons/hi2";
import styled from "styled-components";
import ButtonText from "@tis/ui/ButtonText";
import { monthlyReportCommission } from "../../services/monthlyReportCommission";
import { monthlyReportPeriod } from "./reportPeriod";

const BackLink = styled(ButtonText)`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  white-space: nowrap;
  align-self: flex-start;
  font-size: 1.25rem;
  line-height: 1.2;
  padding: .15rem 0;
  color: var(--color-grey-700);
  &:hover, &:active { color: var(--color-grey-900); text-decoration: underline; }
`;

export default function MonthlyReportBack() {
  const [params] = useSearchParams();
  const { month, year } = monthlyReportPeriod(params);
  const query = new URLSearchParams({
    month: String(month),
    year: String(year),
    komisija: monthlyReportCommission(params.get("komisija")),
  });

  return (
    <BackLink as={Link} to={`/?${query}`}>
      <HiArrowLeft aria-hidden="true" /> Назад
    </BackLink>
  );
}