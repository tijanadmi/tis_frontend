import assert from "node:assert/strict";
import { test } from "node:test";
import { monthlyReportCommission, monthlyReportCommissions } from "./monthlyReportCommission.js";

test("monthly report commission preserves all eight codes and legacy all-selection", () => {
  assert.deepEqual(monthlyReportCommissions.slice(1), ["UP", "ZAM", "VN", "DV", "TSU", "TK", "...", "AUT"]);
  for (let code = 0; code <= 8; code++) assert.equal(monthlyReportCommission(String(code)), String(code));
  for (const value of [null, undefined, "", "9", "03", "3&foo=1", 3]) assert.equal(monthlyReportCommission(value), "0");
});
