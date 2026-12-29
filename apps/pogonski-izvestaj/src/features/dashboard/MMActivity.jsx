import { ActivityPanel, ActivityList, NoActivity } from "./DashboardStyles";

import Heading from "@tis/ui/Heading";
import Row from "@tis/ui/Row";

import MMItem from "./MMItem";
import PropTypes from "prop-types";

function MMActivity({ t1, t2, t3, t4, year, month }) {
  const hasActivity = t1 !== 0 || t2 !== 0 || t3 !== 0 || t4 !== 0;
  // console.log(t1, t2, t3, t4);
  return (
    <ActivityPanel>
      <Row type="horizontal">
        <Heading as="h2">Месечни извештај по тачкама:</Heading>
      </Row>

      {hasActivity ? (
        <ActivityList>
          {t1 !== 0 && (
            <MMItem naziv={"t1"} tacka={t1} year={year} month={month} />
          )}
          {t2 !== 0 && (
            <MMItem naziv={"t2"} tacka={t2} year={year} month={month} />
          )}
          {t3 !== 0 && (
            <MMItem naziv={"t3"} tacka={t3} year={year} month={month} />
          )}
          {t4 !== 0 && (
            <MMItem naziv={"t4"} tacka={t4} year={year} month={month} />
          )}
        </ActivityList>
      ) : (
        <NoActivity>Нема догађаја...</NoActivity>
      )}
    </ActivityPanel>
  );
}

MMActivity.propTypes = {
  t1: PropTypes.number.isRequired,
  t2: PropTypes.number.isRequired,
  t3: PropTypes.number.isRequired,
  t4: PropTypes.number.isRequired,
  year: PropTypes.number.isRequired,
  month: PropTypes.number.isRequired,
};

export default MMActivity;
