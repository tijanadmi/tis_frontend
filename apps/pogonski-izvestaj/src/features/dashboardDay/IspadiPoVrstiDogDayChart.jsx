import { reportTypeColor } from "../monthlyReport/reportValues";
import { ChartBox, ChartContent, LegendList, LegendItem } from "../dashboard/DashboardStyles";
import PropTypes from "prop-types";
import Heading from "@tis/ui/Heading";
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { useDarkMode } from "@tis/ui/context/DarkModeContext";

const categories = [
  ["1", "APU Uspešno"], ["3", "Prol. kvar"], ["4", "Uzas .kvar"],
  ["47", "Ispad"], ["48", "Isp. pod  rukom"], ["49", "APU Neuspešno"],
  ["50", "Smetnja"], ["79", "Potencijalni kvar"], ["84", "Konzum u mraku"],
  ["10", "Traj. kvar"], ["9", "Ostalo"], ["87", "Prekid isporuke"],
];


function prepareData(startData, dogadjaji) {
  // A bit ugly code, but sometimes this is what it takes when working with real data 😅

  function incArrayValue(arr, field) {
    return arr.map((obj) =>
      obj.duration === field ? { ...obj, value: obj.value + 1 } : obj
    );
  }

  const data = dogadjaji
    .reduce((arr, cur) => {
      const num = cur.vrpd;
      if (num === "1") return incArrayValue(arr, "APU Uspešno");
      if (num === "3") return incArrayValue(arr, "Prol. kvar");
      if (num === "4") return incArrayValue(arr, "Uzas .kvar");
      if (num === "47") return incArrayValue(arr, "Ispad");
      if (num === "48") return incArrayValue(arr, "Isp. pod  rukom");
      if (num === "49") return incArrayValue(arr, "APU Neuspešno");
      if (num === "50") return incArrayValue(arr, "Smetnja");
      if (num === "79") return incArrayValue(arr, "Potencijalni kvar");
      if (num === "84") return incArrayValue(arr, "Konzum u mraku");
      if (num === "10") return incArrayValue(arr, "Traj. kvar");
      if (num === "9") return incArrayValue(arr, "Ostalo");
      if (num === "87") return incArrayValue(arr, "Prekid isporuke");
      return arr;
    }, startData)
    .filter((obj) => obj.value > 0);

  return data;
}

function IspadiPoVrstiDogDayChart({ dogadjaji }) {
  const { isDarkMode } = useDarkMode();
  const startData = categories.map(([id, duration]) => ({
    duration, value: 0, color: reportTypeColor(id, isDarkMode),
  }));
  const data = prepareData(startData, dogadjaji);
  const broj = dogadjaji.length;
  const hasDog = broj !== 0;

  // console.log(hasDog, broj);

  return hasDog ? (
    <ChartBox>
      <Heading as="h2">Испади/кварови по врсти догађаја</Heading>
      <ChartContent>
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie
              data={data}
              nameKey="duration"
              dataKey="value"
              innerRadius={70}
              outerRadius={100}
              cx="50%"
              cy="50%"
              paddingAngle={3}
            >
              {data.map((entry) => (
                <Cell fill={entry.color} stroke={entry.color} key={entry.duration} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
        <LegendList aria-label="Легенда дијаграма">
          {data.map((entry) => (
            <LegendItem key={entry.duration} $color={entry.color}>
              <span>{entry.duration}</span>
            </LegendItem>
          ))}
        </LegendList>
      </ChartContent>
    </ChartBox>
  ) : (
    <ChartBox>
      <Heading as="h2">Нема испада/кварова</Heading>
    </ChartBox>
  );
  // <ChartBox>
  //   <Heading as="h2">Испади/кварови по врсти догађаја</Heading>
  //   <ResponsiveContainer width="100%" height={240}>
  //     <PieChart>
  //       <Pie
  //         data={data}
  //         nameKey="duration"
  //         dataKey="value"
  //         innerRadius={70}
  //         outerRadius={100}
  //         cx="40%"
  //         cy="50%"
  //         paddingAngle={3}
  //       >
  //         {data.map((entry) => (
  //           <Cell
  //             fill={entry.color}
  //             stroke={entry.color}
  //             key={entry.duration}
  //           />
  //         ))}
  //       </Pie>
  //       <Tooltip />
  //       <Legend
  //         verticalAlign="middle"
  //         align="right"
  //         width="30%"
  //         layout="vertical"
  //         iconSize={15}
  //         iconType="circle"
  //       />
  //     </PieChart>
  //   </ResponsiveContainer>
  // </ChartBox>
}

IspadiPoVrstiDogDayChart.propTypes = {
  dogadjaji: PropTypes.arrayOf(
    PropTypes.shape({
      datizv: PropTypes.string.isRequired,
    })
  ).isRequired,
};
export default IspadiPoVrstiDogDayChart;
