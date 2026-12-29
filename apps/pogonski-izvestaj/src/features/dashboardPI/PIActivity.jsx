import { ActivityPanel, ActivityList, NoActivity } from "../dashboard/DashboardStyles";

import Heading from "@tis/ui/Heading";
import Row from "@tis/ui/Row";

import PIItem from "./PIItem";
import PropTypes from "prop-types";

function PIActivity({ t1, t2, t3, t4, day, mrcId }) {
  const hasActivity = t1 !== 0 || t2 !== 0 || t3 !== 0 || t4 !== 0;
  // console.log(t1, t2, t3, t4);
  return (
    <ActivityPanel>
      <Row type="horizontal">
        <Heading as="h2">Погонски извештај по тачкама:</Heading>
      </Row>

      {hasActivity ? (
        <ActivityList>
          {t1 !== 0 && (
            <PIItem naziv={"t1"} tacka={t1} day={day} mrcId={mrcId} />
          )}
          {t2 !== 0 && (
            <PIItem naziv={"t2"} tacka={t2} day={day} mrcId={mrcId} />
          )}
          {t3 !== 0 && (
            <PIItem naziv={"t3"} tacka={t3} day={day} mrcId={mrcId} />
          )}
          {t4 !== 0 && (
            <PIItem naziv={"t4"} tacka={t4} day={day} mrcId={mrcId} />
          )}
        </ActivityList>
      ) : (
        <NoActivity>Нема догађаја...</NoActivity>
      )}
    </ActivityPanel>
  );
}

PIActivity.propTypes = {
  t1: PropTypes.number.isRequired,
  t2: PropTypes.number.isRequired,
  t3: PropTypes.number.isRequired,
  t4: PropTypes.number.isRequired,
  day: PropTypes.string.isRequired,
  mrcId: PropTypes.number.isRequired,
};

export default PIActivity;
