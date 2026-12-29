export function reportEventType(row) {
  const id = Object.hasOwn(row, "effective_vrpd") ? row.effective_vrpd : row.vrpd;
  const name = Object.hasOwn(row, "effective_naziv_vrpd")
    ? row.effective_naziv_vrpd : row.naziv_vrpd;
  return {
    id: id == null || id === "" ? null : String(id),
    name: name || (id == null || id === "" ? "Без врсте догађаја" : `Шифра ${id}`),
  };
}

export function reportDuration(row, commission) {
  if (commission === "3" || commission === "4") {
    return row.effective_traj ?? "";
  }
  return row.trajnje ?? "";
}

export function reportYear(value, allowTestYear, today = new Date()) {
  const year = Number(value);
  if (year === 2099 && allowTestYear) return year;
  if (Number.isInteger(year) && year > 0 && year <= today.getFullYear()) return year;
  return today.getMonth() === 0 ? today.getFullYear() - 1 : today.getFullYear();
}

// Map the original PGI palette to S_VRPD codes. Manual outage uses
// a distinct red shade; failed APU retains its green-teal shade.
const reportTypeColors = {
  "1": ["#84cc16", "#4d7c0f"],
  "3": ["#f97316", "#c2410c"],
  "4": ["#eab308", "#a16207"],
  "47": ["#ef4444", "#b91c1c"],
  "48": ["#f87171", "#dc2626"],
  "49": ["#14b8a6", "#0f766e"],
  "50": ["#0ea5e9", "#0369a1"],
  "79": ["#06b6d4", "#0e7490"],
  "84": ["#3b82f6", "#1d4ed8"],
  "10": ["#a855f7", "#7e22ce"],
  "9": ["#06b6d4", "#0e7490"],
  "87": ["#facc15", "#ca8a04"],
};
const unknownTypeColors = [
  ["#64748b", "#94a3b8"], ["#8b5cf6", "#a78bfa"],
  ["#0891b2", "#22d3ee"], ["#db2777", "#f472b6"],
];

export function reportTypeColor(key, isDarkMode = false) {
  const hash = [...key].reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 0);
  const colors = Object.hasOwn(reportTypeColors, key)
    ? reportTypeColors[key] : unknownTypeColors[hash % unknownTypeColors.length];
  return colors[isDarkMode ? 1 : 0];
}

export function reportTypeChartData(rows, isDarkMode = false) {
  const groups = new Map();
  for (const row of rows) {
    const { id, name } = reportEventType(row);
    const key = id ?? "missing";
    if (!groups.has(key)) {
      groups.set(key, { key, duration: name, value: 0, color: reportTypeColor(key, isDarkMode) });
    }
    groups.get(key).value++;
  }
  return [...groups.values()].sort((a, b) => a.key.localeCompare(b.key));
}