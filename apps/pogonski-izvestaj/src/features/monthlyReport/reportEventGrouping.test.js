import assert from "node:assert/strict";
import { test } from "node:test";
import { isReportEventEnd } from "./reportEventGrouping.js";

const item = (id, stamp = "2099-07-05T08:12:01", tipd = "1", id1 = "9999999999999999999") =>
  ({ id_pi_dd: id, datizv_full: stamp, tipd, id1, description: "Identical text" });

test("only the last contiguous physical item of a complete event key has the shared text", () => {
  const rows = [item("1"), item("2"), item("3", "2099-07-05T09:12:01"), item("4", "2099-07-05T09:12:01", "2"), item("5", "2099-07-05T09:12:01", "2", "9999999999999999998")];
  assert.deepEqual(rows.filter((row, i) => isReportEventEnd(row, rows[i + 1])).map(row => row.id_pi_dd), ["2", "3", "4", "5"]);
  assert.equal(isReportEventEnd({ ...rows[0], datizv_full: null }, { ...rows[1], datizv_full: null }), true);
});

test("a group crossing a page boundary emits text only on its final page", () => {
  const pages = [[item("1"), item("2")], [item("3"), item("4")], [item("5"), item("6", "2099-07-06T00:00:00")]];
  const endings = pages.map((page, i) => page.filter((row, j) =>
    isReportEventEnd(row, page[j + 1] ?? pages[i + 1]?.[0])).map(row => row.id_pi_dd));
  assert.deepEqual(endings, [[], [], ["5", "6"]]);
});