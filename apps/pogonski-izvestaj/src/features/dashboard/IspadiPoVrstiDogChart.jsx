import { reportTypeChartData } from "../monthlyReport/reportValues";
import { ChartBox, ChartContent, LegendList, LegendItem } from "./DashboardStyles";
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

function IspadiPoVrstiDogChart({ dogadjaji }) {
  const { isDarkMode } = useDarkMode();
  const data = reportTypeChartData(dogadjaji, isDarkMode);

  // console.log("Dogadjaji: ", dogadjaji);
  // console.log("Data:", data);

  return (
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
                <Cell
                  fill={entry.color}
                  stroke={entry.color}
                  key={entry.key}
                />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
        <LegendList aria-label="Легенда дијаграма">
          {data.map((entry) => (
            <LegendItem key={entry.key} $color={entry.color}>
              <span>{entry.duration}</span>
            </LegendItem>
          ))}
        </LegendList>
      </ChartContent>
    </ChartBox>
  );
}

IspadiPoVrstiDogChart.propTypes = {
  dogadjaji: PropTypes.arrayOf(
    PropTypes.shape({
      datizv: PropTypes.string.isRequired,
    })
  ).isRequired,
};
export default IspadiPoVrstiDogChart;
