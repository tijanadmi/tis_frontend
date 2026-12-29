export function isReportEventEnd(row, nextRow) {
  if (!nextRow) return true;
  // Only a complete, identical business key identifies a shared event.
  return !["datizv_full", "tipd", "id1"].every(field =>
    row[field] != null && row[field] !== "" && row[field] === nextRow[field]
  );
}