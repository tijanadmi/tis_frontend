import assert from "node:assert/strict";
import { test } from "node:test";
import { reportEventType, reportDuration, reportDurationText, reportYear, reportTypeChartData } from "./reportValues.js";

test("effective type preserves unknown IDs and never borrows the original name", () => {
  assert.deepEqual(reportEventType({ vrpd: "1", naziv_vrpd: "Original", effective_vrpd: "22", effective_naziv_vrpd: null }), { id: "22", name: "Шифра 22" });
  assert.equal(reportEventType({ effective_vrpd: "23", effective_naziv_vrpd: "Uključeno" }).name, "Uključeno");
  assert.equal(reportEventType({ effective_vrpd: null, effective_naziv_vrpd: null }).id, null);
});

test("VN and DV use raw original and preserve zero correction while other commissions keep old display", () => {
  const row = { trajnje: "1:02:00", traj_raw: "26:00", traj_correction: "00:00" };
  assert.deepEqual(reportDuration(row, "3"), { original: "26:00", correction: "VN: 00:00" });
  assert.equal(reportDuration(row, "4").correction, "DV: 00:00");
  assert.deepEqual(reportDuration(row, "2"), { original: "1:02:00", correction: null });
  assert.deepEqual(reportDuration({ traj_raw: null, traj_correction: null }, "4"), { original: "", correction: null });
});

test("duration units and null are distinct", () => {
  assert.equal(reportDurationText(1440, "MINUTES"), "24:00");
  assert.equal(reportDurationText(1797, "MINUTES"), "29:57");
  assert.equal(reportDurationText(74, "HOURS"), "03:02");
  assert.equal(reportDurationText(0, "MINUTES"), "00:00");
  assert.equal(reportDurationText(null, "HOURS"), "—");
});

test("chart counts every physical row by effective ID, including duplicate names and missing IDs", () => {
  const rows = [
    { effective_vrpd: "100", effective_naziv_vrpd: "Same" },
    { effective_vrpd: "100", effective_naziv_vrpd: "Same" },
    { effective_vrpd: "101", effective_naziv_vrpd: "Same" },
    { effective_vrpd: "999", effective_naziv_vrpd: null },
    { effective_vrpd: null, effective_naziv_vrpd: null },
  ];
  const data = reportTypeChartData(rows, ["red", "blue"]);
  assert.equal(data.length,4);
  assert.equal(data.reduce((sum,row)=>sum+row.value,0),5);
  assert.equal(data.find(row=>row.key==="999").duration,"Шифра 999");
  assert.deepEqual(reportTypeChartData([...rows].reverse(),["red","blue"]),data);
});

test("2099 is selectable only when the explicit development flag is enabled", () => {
  const today = new Date(2026,11,28);
  assert.equal(reportYear("2099",false,today),2026);
  assert.equal(reportYear("2099",true,today),2099);
  assert.equal(reportYear("2020",false,today),2020);
  assert.equal(reportYear("2100",true,today),2026);
});