import { ActivityItem } from "../dashboard/DashboardStyles";
import { Link } from "react-router-dom";
import PropTypes from "prop-types";

import Tag from "@tis/ui/Tag";
// import { Flag } from "@tis/ui/Flag";
import Button from "@tis/ui/Button";

function PIItem({ naziv, tacka, day, mrcId }) {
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
        to={`/pogonski/${naziv}?day=${day}&mrcId=${mrcId}`}
      >
        Детаљи
      </Button>
    </ActivityItem>
  );
}

PIItem.propTypes = {
  naziv: PropTypes.string.isRequired,
  tacka: PropTypes.number.isRequired,
  day: PropTypes.string.isRequired,
  mrcId: PropTypes.number.isRequired,
};
export default PIItem;
