import assert from "node:assert/strict";
import { test } from "node:test";
import { reportEventType, reportDuration, reportYear, reportTypeChartData } from "./reportValues.js";

test("effective type preserves unknown IDs and never borrows the original name", () => {
  assert.deepEqual(reportEventType({ vrpd: "1", naziv_vrpd: "Original", effective_vrpd: "22", effective_naziv_vrpd: null }), { id: "22", name: "Шифра 22" });
  assert.equal(reportEventType({ effective_vrpd: "23", effective_naziv_vrpd: "Uključeno" }).name, "Uključeno");
  assert.equal(reportEventType({ effective_vrpd: null, effective_naziv_vrpd: null }).id, null);
});

test("VN and DV display only effective duration, including zero, and other commissions keep old display", () => {
  for (const [original, corrected] of [["02:30", "24:00"], ["29:57", "120:15"], ["35:12", "1:02"], ["01:00", "00:00"]]) {
    const row = { trajnje: "1:02:00", traj_raw: original, traj_correction: corrected, effective_traj: corrected };
    for (const commission of ["3", "4"]) {
      assert.equal(reportDuration(row, commission), corrected);
      assert.equal(reportDuration({ ...row, traj_correction: null, effective_traj: original }, commission), original);
      assert.equal(reportDuration({ ...row, effective_traj: null }, commission), "");
    }
    for (const commission of ["0", "1", "2", "5", "6", "7", "8"]) {
      assert.equal(reportDuration(row, commission), "1:02:00");
    }
  }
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