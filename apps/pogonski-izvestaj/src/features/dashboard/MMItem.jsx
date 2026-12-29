import { ActivityItem } from "./DashboardStyles";
import { Link, useSearchParams } from "react-router-dom";
import { monthlyReportCommission } from "../../services/monthlyReportCommission";
import PropTypes from "prop-types";

import Tag from "@tis/ui/Tag";
// import { Flag } from "@tis/ui/Flag";
import Button from "@tis/ui/Button";
import { useUser } from "@tis/auth/useUser";

import { openPiMmPdfReport } from "../../services/apiReports";
import { getMonthStartEnd } from "@tis/utils/helpers";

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
    <ActivityItem>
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
    </ActivityItem>
  );
}

MMItem.propTypes = {
  naziv: PropTypes.string.isRequired,
  tacka: PropTypes.number.isRequired,
  year: PropTypes.number.isRequired,
  month: PropTypes.number.isRequired,
};
export default MMItem;
