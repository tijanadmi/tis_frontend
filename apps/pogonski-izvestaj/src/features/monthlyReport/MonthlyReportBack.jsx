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