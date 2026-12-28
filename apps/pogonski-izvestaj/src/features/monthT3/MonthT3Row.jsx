import { reportDuration, reportEventType } from "../monthlyReport/reportValues";
import styled from "styled-components";
import PropTypes from "prop-types";

// import Tag from "@tis/ui/Tag";
import Table from "@tis/ui/Table";

// const Room = styled.div`
//   font-size: 1.6rem;
//   font-weight: 600;
//   color: var(--color-grey-600);
//   font-family: "Sono";
// `;

const Stacked = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.2rem;

  & span {
    font-size: 1.4rem;
    font-weight: 500;
  }

  & span:last-child {
    color: var(--color-grey-500);
  }
`;

function MonthT3Row({
  pk,
  commission,
}) {
  const {
    id: id,
    stav,
    datizv,
    vrepoc,
    vrezav,

    id1,
    id2,
    ob_sif,
    naz_ob,
    polje_trafo,

    uzrok,
    weather_conditions,
  } = pk;
  const duration = reportDuration(pk, commission);
  //   const navigate = useNavigate();
  //   const { checkout, isCheckingOut } = useCheckout();
  //   const { deleteBooking, isDeleting } = useDeleteBooking();

  // console.log("prekidik u IDKRow:", id, vrepoc, ob_sif);

  // let pr;
  // if (id_s_vr_prek === "1") {
  //   pr = "planiran";
  // } else {
  //   pr = "neplaniran";
  // }
  // const processedToTagName = {
  //   neplaniran: "red",
  //   planiran: "blue",
  // };

  return (
    <Table.Row>
      {/* <Room>{ob_opis}</Room> */}
      {/* <Stacked>
        <span>{stav}</span>
      </Stacked> */}
      <Stacked>
        <span>{id}</span>
      </Stacked>
      <Stacked>
        <span>{id1}</span>
      </Stacked>
      <Stacked>
        <span>{id2}</span>
      </Stacked>

      <Stacked>
        <span>{datizv}</span>
      </Stacked>

      <Stacked>
        {/* <span>{format(new Date(vrepoc), "MMM dd yyyy")}</span>
        <span>{format(new Date(vrezav), "MMM dd yyyy")}</span> */}
        <span>{vrepoc}</span>
        <span>{vrezav}</span>
      </Stacked>
      <Stacked>
        <span>{duration.original}</span>
        {duration.correction !== null && <span>{duration.correction}</span>}
      </Stacked>
      {/* <Stacked>
        <span>{podvrsta_prek}</span>
      </Stacked> */}

      {/* <Tag type={processedToTagName[pr]}>{pr.replace("-", " ")}</Tag> */}

      <Stacked>
        <span>{ob_sif}</span>
        <span>{naz_ob}</span>
      </Stacked>
      <Stacked>
        <span>{polje_trafo}</span>
      </Stacked>
      <Stacked>
        <span>{reportEventType(pk).name}</span>
        <span>{weather_conditions}</span>
      </Stacked>
      <Stacked>
        <span>{uzrok}</span>
      </Stacked>
    </Table.Row>
  );
}

MonthT3Row.propTypes = {
  pk: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    datizv: PropTypes.string.isRequired,
    vrepoc: PropTypes.string.isRequired,
    vrezav: PropTypes.string,
    trajnje: PropTypes.string,
    id1: PropTypes.string,
    id2: PropTypes.string,
    stav: PropTypes.string,
    ob_sif: PropTypes.string,
    naz_ob: PropTypes.string,
    polje_trafo: PropTypes.string,
    naziv_vrpd: PropTypes.string,
    uzrok: PropTypes.string,
    weather_conditions: PropTypes.string,
  }).isRequired,
};

export default MonthT3Row;
