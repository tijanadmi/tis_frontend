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
  const data = reportTypeChartData(rows);
  assert.equal(data.length,4);
  assert.equal(data.reduce((sum,row)=>sum+row.value,0),5);
  assert.equal(data.find(row=>row.key==="999").duration,"Шифра 999");
  assert.deepEqual(reportTypeChartData([...rows].reverse()), data);
});

test("effective event codes retain semantic palette in either theme and independently of ordering", () => {
  const expected = {
    "1": ["#84cc16", "#4d7c0f"], "3": ["#f97316", "#c2410c"],
    "4": ["#eab308", "#a16207"], "47": ["#ef4444", "#b91c1c"],
    "48": ["#f87171", "#dc2626"], "49": ["#14b8a6", "#0f766e"],
    "50": ["#0ea5e9", "#0369a1"], "79": ["#06b6d4", "#0e7490"],
    "84": ["#3b82f6", "#1d4ed8"], "10": ["#a855f7", "#7e22ce"],
    "9": ["#06b6d4", "#0e7490"], "87": ["#facc15", "#ca8a04"],
  };
  const rows = Object.keys(expected).map(id => ({ vrpd: "12", effective_vrpd: id }));
  for (const dark of [false, true]) {
    const result = reportTypeChartData([...rows, { effective_vrpd: "999" }], dark);
    for (const row of result) {
      if (expected[row.key]) assert.equal(row.color, expected[row.key][Number(dark)]);
      assert.equal(row.color, reportTypeChartData([{ effective_vrpd: row.key }], dark)[0].color);
    }
    assert.equal(result.length, 13);
    assert.deepEqual(reportTypeChartData([...rows].reverse(), dark), result.filter(row => row.key !== "999"));
  }
});

test("2099 is selectable only when the explicit development flag is enabled", () => {
  const today = new Date(2026,11,28);
  assert.equal(reportYear("2099",false,today),2026);
  assert.equal(reportYear("2099",true,today),2099);
  assert.equal(reportYear("2020",false,today),2020);
  assert.equal(reportYear("2100",true,today),2026);
});
