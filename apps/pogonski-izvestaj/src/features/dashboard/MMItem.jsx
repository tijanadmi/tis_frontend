import styled from "styled-components";
import { Link, useSearchParams } from "react-router-dom";
import { monthlyReportCommission } from "../../services/monthlyReportCommission";
import PropTypes from "prop-types";

import Tag from "@tis/ui/Tag";
// import { Flag } from "@tis/ui/Flag";
import Button from "@tis/ui/Button";
import { useUser } from "@tis/auth/useUser";

import { openPiMmPdfReport } from "../../services/apiReports";
import { getMonthStartEnd } from "@tis/utils/helpers";

const StyledTodayItem = styled.li`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 3.5rem auto auto;
  gap: .6rem;
  align-items: center;

  font-size: 1.25rem;
  padding: .45rem 0;
  border-bottom: 1px solid var(--color-grey-100);

  &:first-child {
    border-top: 1px solid var(--color-grey-100);
  }

  & button, & a { font-size: 1.2rem; padding: .3rem .6rem; }
  & > :first-child { overflow-wrap: anywhere; white-space: normal; }
  @media (max-width: 560px) {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 0.8rem 1.2rem;
    padding: .6rem 0;

    & > :nth-child(1) {
      justify-self: start;
      max-width: 100%;
    }

    & > :nth-child(2) {
      justify-self: end;
    }

    & > :nth-child(3),
    & > :nth-child(4) {
      width: 100%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
  }
`;

function MMItem({ naziv, tacka, year, month }) {
  const [searchParams] = useSearchParams();
  const commission = monthlyReportCommission(searchParams.get("komisija"));
  const { user } = useUser();
  const TIPD_MAP = {
    t1: "1",
    t2: "2",
    t3: "3",
    t4: "4",
  };

  const handlePdf = () => {
    const { firstDay, lastDay } = getMonthStartEnd(month, year);

    openPiMmPdfReport({
      startDate: firstDay,
      endDate: lastDay,
      tipd: TIPD_MAP[naziv] ?? "%", // ili kako već mapiraš
      komisija: commission,
      expectedUser: user?.user_id,
    });
  };


  return (
    <StyledTodayItem>
      {/* <Guest>{naziv}</Guest> */}
      {naziv === "t1" && <Tag type="red">Испади/кварови</Tag>}
      {naziv === "t2" && <Tag type="blue">Искључења/Укључења</Tag>}
      {naziv === "t3" && <Tag type="green">Дужи кварови</Tag>}
      {naziv === "t4" && <Tag type="blue">Проблематика погона мреже</Tag>}
      <div>{tacka} </div>

      <Button
        size="small"
        variation="primary"
        as={Link}
        to={`/mesecni/${naziv}?month=${month}&year=${year}&komisija=${commission}`}
      >
        Детаљи
      </Button>
      <Button
        size="small"
        variation="pdf"
        onClick={handlePdf}
      >
        📄 PDF
      </Button>
    </StyledTodayItem>
  );
}

MMItem.propTypes = {
  naziv: PropTypes.string.isRequired,
  tacka: PropTypes.number.isRequired,
  year: PropTypes.number.isRequired,
  month: PropTypes.number.isRequired,
};
export default MMItem;
