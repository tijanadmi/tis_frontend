import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

const idPiDd = "9007199254740993";
const datizv = "2099-07-05T12:12:12";
const operation = {
  idOperacije: "op", vreme: "2099-08-11T12:13:14.123456Z", korisnik: "Demo", komisija: { naziv: "VN" },
  izmene: [
    { obuhvat: "dogadjaj", idIstorije: "31", labela: "Текст",
      prethodno: { stanje: "null", ucitano: true }, novo: { stanje: "empty", ucitano: true, vrednost: "" } },
    { obuhvat: "stavka", idPiDd, idIstorije: "31", labela: "Опис",
      prethodno: { stanje: "content", ucitano: true, vrednost: " " },
      novo: { stanje: "content", ucitano: false, duzina: 4435 } },
  ],
};

export function historyResponse(control, url, request, json) {
  if (control.pendingHistory && url.searchParams.get("komisija") === "4") {
    control.pendingHistory.push(() => historyResponse(control, url, request, json));
    return;
  }
  const params = Object.fromEntries(url.searchParams);
  (control.reads ??= []).push({ params, identity: request.headers["x-pgi-preparation-identity"] });
  if (url.pathname.endsWith("/vrednosti")) {
    return json({ idIstorije: "31", prethodno: operation.izmene[1].prethodno,
      novo: { stanje: "content", vrednost: "љ".repeat(4435) } });
  }
  if (params.komisija === "7") return json({ code:"internal_error" }, 500);
  if (params.komisija === "8") return json({ totalGroups: 0, groupsWithHistory: 0, nextCursor: null, dogadjaji: [] });
  const single = params.tipd !== "0" || params.cursor;
  const dogadjaji = Array.from({ length: single ? 1 : 20 }, (_, i) => {
    const tipd = Number(params.tipd) || 4 - i % 4;
    return { kljuc: { datizv, tipd, id1: params.cursor ? "21" : String(i + 1) },
      zaglavlje: { mrc: tipd === 4 ? "MRC" : null, izabraneKomisije: tipd === 4 ? ["1", "4"] : ["2", "4", "8"] },
      stavke: tipd === 4 ? [] : [{ idPiDd, id2: null, objekat: "DEMO", pocetak: "08:00", kraj: "09:00" },
        { idPiDd: "9007199254740994", id2: "9007199254740993123", objekat: "TEST" }],
      operacije: tipd === 1 ? [operation] : [] };
  });
  return json({ totalGroups: params.tipd === "0" ? 21 : 1, groupsWithHistory: params.tipd === "0" ? 5 : Number(params.tipd === "1"),
    dogadjaji, nextCursor: single ? null : "abc_X" });
}

export async function historyScenario({ send, evaluate, wait, control, url }) {
  const click = selector => evaluate(`document.querySelector('${selector}').click()`);
  const select = (i, value) => evaluate(`(() => {
    const el = document.querySelectorAll("[data-report-header] select")[${i}];
    el.value = "${value}"; el.dispatchEvent(new Event("change", {bubbles:true}));
  })()`);
  const has = text => `document.body.innerText.includes("${text}")`;
  const counter = `[...document.querySelectorAll("[data-monthly-report-table] > div:first-child strong")].map(n=>n.textContent).join(",")`;
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: url + "/?month=7&year=2099&komisija=4" });
  await wait('!!document.querySelector("h1 + button")', "dashboard");
  await click("h1 + button");
  await wait('document.querySelectorAll("article").length === 20', "whole page");
  assert.deepEqual(control.reads[0].params, { month: "7", year: "2099", komisija: "4", tipd: "0" });
  assert.equal(await evaluate(counter), "21,5");
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll("[role=region] h2"), h=>h.textContent.slice(0,2))'), ["Т1","Т2","Т3","Т4"]);
  for (const text of ["Нема евидентираних WEB измена", "Један размак", "Празно (NULL)", "Празан текст", "Ставка · DEMO · 08:00 – 09:00 · Опис",
    "Ставка 9007199254740993123", "Изабране комисије · ZAM, DV, AUT", "Изабране комисије · UP, DV"]) {
    assert.ok(await evaluate(has(text)), text);
  }
  assert.equal(await evaluate('document.querySelector("article li strong").textContent'), "Ставка");
  assert.ok(control.reads.every(r => !r.params.idIstorije));
  await click("article button");
  await wait('document.body.innerText.includes("љ".repeat(4435))', "long CLOB");
  assert.deepEqual(control.reads.at(-1).params, { ...control.reads[0].params, eventTipd:"1", id1:"4", datizv, idPiDd, idIstorije:"31", obuhvat:"stavka" });
  for (const width of [420, 1280]) {
    await send("Emulation.setDeviceMetricsOverride", { width, height: 800, deviceScaleFactor: 1, mobile: false });
    for (const theme of ["light-mode", "dark-mode"]) {
      if (!await evaluate(`document.documentElement.classList.contains("${theme}")`)) await click("body header li:first-child button");
      await wait(`document.documentElement.classList.contains("${theme}")`, theme);
      await delay(350);
      assert.ok(await evaluate('Array.from(document.querySelectorAll("article pre")).every(p=>p.scrollWidth<=p.clientWidth+1)'));
      assert.ok(await evaluate(`(() => {
        const region = document.querySelector("[role=region]");
        const header = document.querySelector("[data-report-header]");
        const top = header.getBoundingClientRect().top;
        region.scrollTop = 350;
        return region.scrollTop > 0 && header.getBoundingClientRect().top === top;
      })()`));
      assert.ok(await evaluate('document.querySelector("main").scrollWidth <= document.querySelector("main").clientWidth + 1'), "horizontal overflow");
    }
  }
  const nav = '[aria-label="Странице историје"]';
  await click(nav + " button:last-child");
  await wait(has("Догађај 21"), "next page");
  assert.equal(control.reads.at(-1).params.cursor, "abc_X");
  await click(nav + " button");
  await wait('document.querySelectorAll("article").length === 20', "previous page");
  await click(nav + " button:last-child");
  await wait(has("Догађај 21"), "next again");
  await select(3, 4);
  await wait(counter + ' === "1,0"', "point resets page");
  assert.equal(control.reads.at(-1).params.cursor, undefined);
  await select(2, 8);
  await wait(has("Нема догађаја за изабране услове."), "empty");
  assert.equal(await evaluate(counter), "0,0");
  await select(2, 7);
  await wait(has("Историја није могла да се учита."), "failed list");
  const count = control.reads.length;
  await delay(250);
  assert.equal(control.reads.length, count, "no automatic retries after 500");
  await select(2, 8);
  await wait(has("Нема догађаја за изабране услове."), "empty again");
  await select(0, 6);
  await wait("new URLSearchParams(location.search).get('month') === '6'", "month changed");
  await select(1, new Date().getFullYear());
  await wait("new URLSearchParams(location.search).get('year') === String(new Date().getFullYear())", "year changed");
  await wait(has("Нема догађаја за изабране услове."), "settled filters");
  await click("[data-detail-report] > a");
  await wait('!!document.querySelector("h1 + button")', "back");
  assert.deepEqual(await evaluate('Object.fromEntries(new URLSearchParams(location.search))'),
    { month:"6", year:String(new Date().getFullYear()), komisija:"8" });
  await click("h1 + button");
  await wait(has("Нема догађаја за изабране услове."), "reopen");
  async function holdRead(id) {
    control.pendingHistory = [];
    await select(2, id);
    for (let i = 0; i < 100 && !control.pendingHistory.length; i++) await delay(50);
    assert.ok(control.pendingHistory.length);
  }
  function release() {
    const replies = control.pendingHistory;
    delete control.pendingHistory;
    replies.forEach(reply => reply());
  }
  await holdRead(4);
  await select(2, 8);
  await wait(has("Нема догађаја за изабране услове."), "new filter");
  release();
  await delay(200);
  assert.equal(await evaluate(counter), "0,0");
  await holdRead(4);
  control.profileId = 999;
  release();
  await wait(has("Историја измена није доступна"), "changed identity");
  assert.ok(!await evaluate('document.querySelector("article") !== null'));
  assert.ok(control.reads.every(r => r.identity === "101:203:3"));
  assert.ok(!control.calls.some(op => /POST|lock|heartbeat|release|izmene/.test(op)));
}
