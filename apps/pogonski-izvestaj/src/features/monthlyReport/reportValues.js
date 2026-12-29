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
  const label = commission === "3" ? "VN" : commission === "4" ? "DV" : null;
  return {
    original: label ? row.traj_raw ?? "" : row.trajnje ?? "",
    correction: label && row.traj_correction != null
      ? `${label}: ${row.traj_correction}` : null,
  };
}

export function reportYear(value, allowTestYear, today = new Date()) {
  const year = Number(value);
  if (year === 2099 && allowTestYear) return year;
  if (Number.isInteger(year) && year > 0 && year <= today.getFullYear()) return year;
  return today.getMonth() === 0 ? today.getFullYear() - 1 : today.getFullYear();
}

export function reportTypeChartData(rows, colors) {
  const groups = new Map();
  for (const row of rows) {
    const { id, name } = reportEventType(row);
    const key = id ?? "missing";
    if (!groups.has(key)) {
      const hash = [...key].reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 0);
      groups.set(key, { key, duration: name, value: 0, color: colors[hash % colors.length] });
    }
    groups.get(key).value++;
  }
  return [...groups.values()].sort((a, b) => a.key.localeCompare(b.key));
}