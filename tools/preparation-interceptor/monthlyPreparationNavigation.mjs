import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

export async function navigationScenarios({ t, send, evaluate, wait, click, control, port, base, conflict }) {
  const scenario = async (name, run) => {
    if (!process.env.PGI_SCENARIO || name.includes(process.env.PGI_SCENARIO)) await t.test(name, run);
  };
  const prep = "/mesecni/priprema";
  const input = 'input[placeholder="HH:MM"]';
  const start = '[data-action="start"]:enabled';
  const save = '[data-action="save"]:enabled';
  const logout = '[aria-label="Одјави се"]';
  const day = 'a[href$="/dnevni"]';
  const el = selector => "document.querySelector(" + JSON.stringify(selector) + ")";
  const ready = selector => wait("Boolean(" + el(selector) + ")", selector);
  const press = selector => evaluate(el(selector) + ".click()");
  const at = path => wait("location.pathname === " + JSON.stringify(base + path), path);
  const go = path => evaluate("void window.testRouter.navigate(" + JSON.stringify(path) + ")");
  const choose = async label => {
    const button = "[...document.querySelectorAll('button:enabled')].find(b => b.textContent.trim() === " +
      JSON.stringify(label) + ")";
    await wait("Boolean(" + button + ")", label);
    await evaluate(button + ".click()");
  };
  const stay = () => choose("Остани");
  const discard = () => choose("Одбаци измене и настави");
  const accept = () => choose("Сачувај и настави");
  const dialog = () => ready("dialog[open]");
  const commands = () => control.calls.filter(x => /^(POST (release|izmene|logout)|GET logout-status)$/.test(x));
  const reset = () => {
    control.calls.length = 0;
    control.network.length = 0;
    control.jsPosts = 0;
    control.resume = null;
  };
  function verifyLogout(label, expectedPosts, expectedProbes) {
    const count = (list, op) => list.filter(value => value === op).length;
    const physical = count(control.calls, "POST logout");
    const cdp = count(control.network, "POST logout");
    const probes = count(control.calls, "GET logout-status");
    const renewals = count(control.calls, "POST renew_access");
    t.diagnostic(label + " " + JSON.stringify({ js: control.jsPosts, cdp, physical, probes, renewals }));
    assert.equal(control.jsPosts, expectedPosts);
    assert.equal(cdp, expectedPosts);
    assert.ok(physical >= expectedPosts);
    assert.equal(probes, expectedProbes);
    assert.equal(renewals, 0);
    assert.equal(count(control.calls, "GET get_user_by_token"), 0);
    assert.ok(control.calls.every(op => ["POST logout", "GET logout-status"].includes(op)), control.calls.join(","));
  }
  const check = async (fn) => {
    for (let i = 0; i < 150 && !fn(); i++) await delay(40);
    assert.ok(fn(), JSON.stringify(control.calls));
  };
  async function open(path = prep) {
    await send("Page.navigate", { url: "http://127.0.0.1:" + port + base + path });
    await ready(path === prep ? start : "main h1");
  }
  async function edit(dirty = true) {
    await at(prep);
    await ready(start);
    reset();
    await click(start);
    await ready(input);
    if (dirty) {
      await click(input);
      await evaluate(el(input) + ".select()");
      await send("Input.insertText", { text: "01:30" });
      await ready(save);
    }
  }
  await send("Page.enable");
  await send("Network.enable");
  await send("Runtime.enable");
  await send("Runtime.addBinding", { name: "reportPost" });
  await send("Fetch.enable", { patterns: [{ urlPattern: "http://localhost:5100/*" }] });
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `
    const originalFetch = window.fetch;
    window.logoutPosts = 0;
    window.fetch = function(url, options) {
      if (String(url).endsWith("/users/logout") && options.method === "POST") {
        window.logoutPosts++;
        window.reportPost("post");
      }
      return originalFetch.apply(this, arguments);
    };
  ` });
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 850, deviceScaleFactor: 1, mobile: false });

  for (const stayFirst of [true, false]) {
    await scenario("UI16 first pointer click after focus " + (stayFirst ? "stay" : "save"), async () => {
      await open();
      await evaluate(`document.documentElement.classList.toggle("dark-mode", ${!stayFirst})`);
      await edit();
      await press(day);
      await dialog();
      const label = stayFirst ? "Остани" : "Сачувај и настави";
      await wait("document.hasFocus()", "active document");
      await evaluate(`(() => {
        window.uiDialog = document.querySelector("dialog[open]");
        window.uiTarget = [...uiDialog.querySelectorAll("button")].find(b => b.textContent === ${JSON.stringify(label)});
        window.uiEvents = [];
        for (const name of ["focus","blur","visibilitychange","pointerdown","click"])
          window.addEventListener(name, e => uiEvents.push(name + ":" + (e.target === uiTarget)), true);
      })()`);
      const point = () => evaluate(`(() => {
        const r = uiTarget.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      })()`);
      await wait("uiTarget && !uiTarget.disabled", "enabled decision");
      assert.deepEqual(await evaluate(`[...uiDialog.querySelectorAll("button")].map(button => {
        const style = getComputedStyle(button);
        return [button.dataset.tone, style.backgroundColor, style.borderLeftWidth];
      })`), [
        ["save", "rgb(22, 101, 52)", "1px"],
        ["discard", stayFirst ? "rgb(255, 247, 237)" : "rgb(67, 20, 7)", "1px"],
        ["neutral", stayFirst ? "rgb(255, 255, 255)" : "rgb(24, 33, 47)", "1px"],
      ]);
      const initial = await point();
      const authCount = () => control.calls.filter(x => x === "GET get_user_by_token").length;
      const before = authCount();
      control.pauseHeartbeat = true;
      control.resumeHeartbeat = null;
      try {
        await control.switchTab(() => wait("document.hidden", "background tab"));
        await wait("!document.hidden && document.hasFocus()", "foreground tab");
        await check(() => control.resumeHeartbeat);
        await wait("document.querySelector('[data-action=save]').disabled", "lease recheck");
        await go("/pogonski");
        const pending = await point();
        assert.ok(await evaluate("uiDialog.open && uiTarget.isConnected && uiDialog.querySelector('button').disabled"));
        assert.equal(await evaluate("uiTarget.disabled"), !stayFirst);
        assert.deepEqual(commands(), []);
        const mouse = type => send("Input.dispatchMouseEvent", { ...initial, type, button: "left", clickCount: 1 });
        const resume = async () => {
          control.pauseHeartbeat = false;
          control.resumeHeartbeat();
          await ready(save);
        };
        if (!stayFirst) await resume();
        await mouse("mousePressed");
        if (!stayFirst) {
          // Force a second lease check inside the enabled pointer gesture.
          control.pauseHeartbeat = true;
          control.resumeHeartbeat = null;
          await evaluate("window.dispatchEvent(new Event('focus'))");
          await check(() => control.resumeHeartbeat);
          await wait("document.querySelector('[data-action=save]').disabled", "second recheck");
        }
        await resume();
        await mouse("mouseReleased");
        t.diagnostic(JSON.stringify({label, initial, pending, events: await evaluate("uiEvents"), auth: authCount() - before}));
        assert.deepEqual(pending, initial);
        assert.ok(await evaluate("uiEvents.includes('pointerdown:true') && uiEvents.includes('click:true')"));
        assert.ok(authCount() > before);
        if (stayFirst) {
          await wait("!document.querySelector('dialog[open]')", "stay");
          await at(prep);
          await ready(save);
          assert.equal(await evaluate(el(input) + ".value"), "01:30");
          assert.deepEqual(commands(), []);
          await press(day);
          await discard();
          await at("/dnevni");
        } else {
          await at("/dnevni");
          assert.deepEqual(commands(), ["POST izmene", "POST release"]);
        }
      } finally {
        if (control.pauseHeartbeat) control.resumeHeartbeat?.();
        control.pauseHeartbeat = false;
      }
    });
  }

  await scenario("A01 A02 direct URLs and fallback", async () => {
    for (const path of ["/", "/dnevni", "/pogonski", ...["mesecni", "dnevni", "pogonski"]
      .flatMap(group => [1, 2, 3, 4].map(i => "/" + group + "/t" + i)), prep]) {
      await open(path);
      await at(path);
      await wait("window.testRouter?.state.matches.at(-1).route." +
        (path === "/" ? "index === true" : "path === " + JSON.stringify(path.slice(1))), path);
    }
    await open("/unrecognized");
    await wait("window.testRouter?.state.matches.at(-1).route.index && ['" + base + "', '" + base + "/'].includes(location.pathname)", "root redirect");
  });
  await open();
  await scenario("A03 A04 A07 A10 A11 A16 sidebar, programmatic, portal and stay", async () => {
    await press(day);
    await at("/dnevni");
    await go(prep);
    await edit();
    await go("/pogonski");
    await dialog();
    await stay();
    for (const name of ["ТИС портал", "Почетни мени"]) {
      await press('a[aria-label="' + name + '"]');
      await dialog();
      await stay();
    }
    await ready(save);
    await press(day);
    await dialog();
    await press('a[aria-label="ТИС портал"]');
    await press(logout);
    assert.equal(await evaluate("document.querySelectorAll('dialog[open]').length"), 1);
    assert.deepEqual(commands(), []);
    await discard();
    await at("/dnevni");
    assert.deepEqual(commands(), ["POST release"]);
  });
  await scenario("A12 modified portal links and local period/point regression", async () => {
    await go(prep);
    await ready(start);
    const month = 'label:has(option[value="12"]) select';
    const year = 'input[inputmode="numeric"]';
    const point = 'label:has(option[value="4"]):not(:has(option[value="5"])) select';
    async function change(selector, value) {
      await evaluate("(() => {const s=" + el(selector) + ";s.value='" + value + "';s.dispatchEvent(new Event('change',{bubbles:true}))})()");
    }
    const next = await evaluate("Number(" + el(month) + ".value)%12+1");
    await change(month, next);
    await wait(el(month) + ".value === '" + next + "'", "month changed");
    await click(year);
    await evaluate(el(year) + ".select()");
    await send("Input.insertText", { text: "2020" });
    await evaluate(el(year) + ".blur()");
    await wait(el(year) + ".value === '2020'", "year changed");
    await edit();
    const prevented = await evaluate(`(() => {
      const blocked = [];
      for (const a of document.querySelectorAll("aside > a")) {
        for (const init of [{ctrlKey:true},{metaKey:true},{shiftKey:true},{button:1}]) {
          document.addEventListener("click", e => {
            blocked.push(e.defaultPrevented);
            e.preventDefault();
          }, {once:true});
          a.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true,...init}));
        }
      }
      return blocked;
    })()`);
    assert.deepEqual(prevented, Array(8).fill(false));
    await change(point, 2);
    await stay();
    await ready(save);
    assert.equal(await evaluate(el(point) + ".value"), "1");
    await change(point, 2);
    await discard();
    await wait(el(point) + ".value === '2'", "point changed");
    assert.deepEqual(commands(), []);
    await press(day);
    await at("/dnevni");
    assert.deepEqual(commands(), ["POST release"]);
  });
  await scenario("A05 A06 A08 A09 A15 first POP survives later POPs", async () => {
    await go(prep);
    await ready(start);
    await go("/pogonski?mrcId=9");
    await at("/pogonski");
    await ready("main h1");
    await evaluate("history.back()");
    await edit();
    const idx = await evaluate("history.state.idx");
    await evaluate("history.back()");
    await dialog();
    await at(prep);
    await stay();
    await wait("!document.querySelector('dialog[open]')", "reset blocker");
    await ready(save);
    await evaluate("history.forward()");
    await dialog();
    await at(prep);
    await evaluate("history.back()");
    await delay(300);
    await at(prep);
    await discard();
    await at("/pogonski");
    assert.equal(await evaluate("history.state.idx"), idx + 1);
    assert.deepEqual(commands(), ["POST release"]);
  });
  await scenario("A13 A20 clean exit waits for RELEASE", async () => {
    await go(prep);
    await edit(false);
    control.hold = "POST release";
    await press(day);
    await check(() => control.resume);
    await go("/pogonski");
    await at(prep);
    control.resume();
    await at("/dnevni");
    assert.deepEqual(commands(), ["POST release"]);
  });
  await scenario("A14 A17 SAVE before RELEASE, no replay", async () => {
    for (const alreadySaving of [false, true]) {
      await go(prep);
      await edit();
      control.hold = "POST izmene";
      if (alreadySaving) await press(save);
      else { await press(day); await accept(); }
      await check(() => control.resume);
      await press(day);
      await at(prep);
      assert.deepEqual(commands(), ["POST izmene"]);
      control.resume();
      await at("/dnevni");
      assert.deepEqual(commands(), ["POST izmene", "POST release"]);
    }
  });
  await scenario("A25 pending ACQUIRE", async () => {
    await go(prep);
    await ready(start);
    reset();
    control.delayAcquire = true;
    await press(start);
    await check(() => control.resume);
    await press(day);
    await at(prep);
    control.delayAcquire = false;
    control.resume();
    await at("/dnevni");
    assert.deepEqual(commands(), ["POST release"]);
  });
  await scenario("A18 conflict keeps destination and requires explicit SAVE", async () => {
    await go(prep);
    await edit();
    const now = new Date();
    const prior = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    conflict({ kljuc: { datizv: prior.getFullYear() + "-" + String(prior.getMonth()+1).padStart(2,"0") + "-01T00:00:00",
      id_s_tipd: 1, id1: "91" }, id_pi_dd: "9999999999999999999", polje: "trajanje" });
    await press(day);
    await accept();
    await choose("ЗАДРЖИ МОЈУ ИЗМЕНУ");
    await ready(save);
    assert.deepEqual(commands(), ["POST izmene"]);
    await accept();
    await at("/dnevni");
    assert.deepEqual(commands(), ["POST izmene", "POST izmene", "POST release"]);
  });
  await scenario("A19 unknown SAVE blocks logout", async () => {
    await go(prep);
    await edit();
    control.unknown = true;
    await press(day);
    await accept();
    await ready("[data-conflict]");
    assert.deepEqual(await evaluate(`[...document.querySelectorAll("dialog[open] button[aria-describedby]")].map(button => [
      button.textContent.trim(), Boolean(document.getElementById(button.getAttribute("aria-describedby"))?.textContent),
    ])`), [["ОСВЕЖИ ПОДАТКЕ ИЗ БАЗЕ", true], ["НАСТАВИ СА ИЗМЕНАМА", true]]);
    await press(logout);
    await at(prep);
    assert.deepEqual(commands(), ["POST izmene"]);
    control.unknown = false;
    await choose("Одбаци нацрт и прихвати тренутне податке");
    await at("/dnevni");
    assert.deepEqual(commands(), ["POST izmene", "POST release"]);
  });
  await scenario("A21 A22 unconfirmed release, read-only retry and explicit departure", async () => {
    control.failRelease = true;
    for (const recheck of [true, false]) {
      await go(prep);
      await edit(false);
      await press(day);
      await dialog();
      await choose(recheck ? "Провери поново" : "Напусти страницу");
      await at("/dnevni");
      assert.deepEqual(commands(), ["POST release"]);
    }
    control.failRelease = false;
  });
  await scenario("K04 local and external decisions have one owner, REV03 release retry", async () => {
    const month = 'label:has(option[value="12"]) select';
    const year = 'input[inputmode="numeric"]';
    const point = 'label:has(option[value="4"]):not(:has(option[value="5"])) select';
    const portal = 'a[aria-label="ТИС портал"]';
    const change = (selector, value) => evaluate("(() => { const s=" + el(selector) +
      ";s.value='" + value + "';s.dispatchEvent(new Event('change',{bubbles:true})) })()");
    const position = () => evaluate("[location.href, history.state.idx, history.length]");
    const oneDialog = async () => {
      await dialog();
      assert.equal(await evaluate("document.querySelectorAll('dialog[open]').length"), 1);
    };
    await go("/dnevni?mrcId=9");
    await at("/dnevni");
    await go(prep);
    await ready(start);
    await go("/pogonski?mrcId=9");
    await at("/pogonski");
    await evaluate("history.back()");
    await edit();
    const original = await position();
    const initial = await evaluate(el(month) + ".value");
    const next = Number(initial) % 12 + 1;
    await change(month, next);
    await oneDialog();
    await evaluate("history.back()");
    await delay(250);
    await go("/pogonski");
    await press(logout);
    await press(day);
    await change(point, 2);
    await oneDialog();
    await accept();
    await ready(start);
    await delay(180);
    assert.deepEqual(await position(), original);
    assert.deepEqual(commands(), ["POST izmene", "POST release"]);
    assert.equal(await evaluate(el(month) + ".value"), String(next));
    assert.equal(await evaluate(el(point) + ".value"), "1");

    await edit();
    await click(year);
    await evaluate(el(year) + ".select()");
    await send("Input.insertText", { text: "2020" });
    await evaluate(el(year) + ".blur()");
    await oneDialog();
    await evaluate("history.forward()");
    await delay(250);
    await press(logout);
    await discard();
    await ready(start);
    assert.deepEqual(await position(), original);
    assert.equal(await evaluate(el(year) + ".value"), "2020");
    assert.deepEqual(commands(), ["POST release"]);

    await edit();
    await change(point, 2);
    await oneDialog();
    await press(portal);
    await press(logout);
    await stay();
    await ready(save);
    assert.equal(await evaluate(el(point) + ".value"), "1");
    assert.deepEqual(await position(), original);
    assert.deepEqual(commands(), []);

    for (const first of [day, logout, "back"]) {
      if (first === "back") await evaluate("history.back()");
      else await press(first);
      await oneDialog();
      await change(first === "back" ? point : month, first === "back" ? 2 : initial);
      await delay(180);
      await oneDialog();
      await stay();
      await ready(save);
      assert.deepEqual(await position(), original);
      assert.equal(await evaluate(el(month) + ".value"), String(next));
      assert.equal(await evaluate(el(point) + ".value"), "1");
      assert.deepEqual(commands(), []);
    }

    control.unknown = true;
    await change(month, initial);
    await accept();
    await ready("[data-conflict]");
    await go("/pogonski");
    await press(logout);
    await oneDialog();
    assert.deepEqual(commands(), ["POST izmene"]);
    control.unknown = false;
    control.failRelease = true;
    await choose("Одбаци нацрт и прихвати тренутне податке");
    await check(() => commands().length === 2);
    await ready('[data-action="finish"]:enabled');
    assert.deepEqual(await position(), original);
    assert.equal(await evaluate(el(month) + ".value"), String(next));
    assert.deepEqual(commands(), ["POST izmene", "POST release"]);
    await press(day);
    await oneDialog();
    await change(month, initial);
    await stay();
    control.failRelease = false;
    await press('[data-action="finish"]');
    await ready(start);
    assert.deepEqual(await position(), original);
    assert.deepEqual(commands(), ["POST izmene", "POST release", "POST release"]);
    await press(day);
    await at("/dnevni");
  });
  await scenario("A26 A27 A28 A29 A30 A32 A35 logout and status probe", async () => {
    for (const dirty of [true, false]) {
      await open();
      reset();
      if (dirty) {
        await edit();
        control.failRelease = true;
      }
      await evaluate(el(logout) + ".click();" + el(logout) + "?.click()");
      if (dirty) {
        await discard();
        await choose("Настави одјаву");
      }
      await wait("document.body.textContent.includes('Провери исход одјаве')", "probe");
      assert.equal(await evaluate("!!document.querySelector('[data-monthly-preparation]')"), false);
      await choose("Провери исход одјаве");
      await check(() => commands().at(-2) === "GET logout-status");
      assert.deepEqual(commands(), [...(dirty ? ["POST release"] : []), "POST logout", "GET logout-status", "GET logout-status"]);
      assert.equal(control.calls.slice(control.calls.indexOf("POST logout")).includes("POST renew_access"), false);
      assert.equal(control.prompts, 0);
    }
  });
  await scenario("A29 abrupt socket loss before headers", async () => {
    await open();
    reset();
    control.socketLoss = true;
    await press(logout);
    await wait("document.body.textContent.includes('Провери исход одјаве')", "probe after lost response");
    control.socketLoss = false;
    const calls = await evaluate("window.logoutPosts");
    verifyLogout("A29 loss before every header", 1, 1);
    assert.equal(calls, 1);
    assert.equal(commands().filter(op => op === "GET logout-status").length, 1);
    assert.equal(await evaluate("document.querySelectorAll('dialog[open], [data-monthly-preparation], .tsqd-parent-container').length"), 0);
  });
  await scenario("K02 A29.1 normal logout with different cookie combinations", async () => {
    const url = "http://127.0.0.1:" + port + "/mock";
    for (const [label, names] of [["valid", ["access_token","refresh_token"]],
      ["expired", ["access_token","refresh_token"]], ["refresh only", ["refresh_token"]],
      ["access only", ["access_token"]], ["absent", []]]) {
      await open();
      for (const name of names) {
        await send("Network.setCookie", { url, name, value: name === "access_token" ? label.replace(" ", "-") : "synthetic",
          httpOnly: true, path: "/mock" });
      }
      control.success = true;
      reset();
      await press(logout);
      await wait("location.pathname === '/login'", label);
      assert.deepEqual(control.cookies, names);
      verifyLogout(label, 1, 0);
      control.success = false;
    }
  });
  await scenario("A29.2 A29.3 first loss, signed_out, session_present and explicit retry", async () => {
    for (const mode of ["first", "signed_out", "session_present"]) {
      await open();
      control.firstLoss = mode === "first";
      control.logoutStatus = mode === "session_present" ? mode : "signed_out";
      reset();
      await press(logout);
      if (mode === "session_present") {
        await wait("document.body.textContent.includes('Поново покрени одјаву')", "explicit retry");
        verifyLogout("after headers", 1, 1);
        control.success = true;
        await choose("Поново покрени одјаву");
      }
      await wait("location.pathname === '/login'", mode);
      const probes = mode === "first" && commands().length > 1 && commands().at(-1) === "POST logout" ? 0 : 1;
      verifyLogout(mode, mode === "session_present" ? 2 : 1, probes);
      control.success = false;
      control.logoutStatus = undefined;
    }
  });
  await scenario("K03 A29.5 terminal cache and developer tools", async () => {
    control.failRelease = false;
    await open();
    await edit();
    await press(logout);
    await dialog();
    await stay();
    await ready(save);
    assert.ok(await evaluate("window.testClient.getQueryCache().getAll().length > 0"));
    assert.deepEqual(commands(), []);
    if (!await evaluate("document.querySelector('.tsqd-parent-container')?.innerText.includes('priprema')")) await press(".tsqd-parent-container button");
    await wait("document.querySelector('.tsqd-parent-container')?.innerText.includes('priprema')", "open Devtools");
    await evaluate(`(() => {
      window.delayed = [];
      for (const key of ["success","failure"]) {
        window.testClient.fetchQuery({ queryKey: ["pgi", key], retry: false,
          queryFn: ({signal}) => new Promise((resolve,reject) => {
            window.delayed.push({signal, resolve, reject});
          })
        }).catch(()=>{});
      }
    })()`);
    assert.equal(await evaluate("window.testClient.isFetching() >= 2"), true);
    await press(logout);
    await discard();
    await wait("document.body.textContent.includes('Провери исход одјаве')", "unconfirmed");
    assert.equal(await evaluate("window.delayed.every(q => q.signal.aborted)"), true);
    const clean = "window.testClient.getQueryCache().getAll().length === 0 && " +
      "!document.querySelector('dialog, [data-monthly-preparation], .tsqd-parent-container')";
    assert.ok(await evaluate(clean));
    await evaluate("window.delayed[0].resolve({private:true});window.delayed[1].reject(Error());window.dispatchEvent(new Event('focus'))");
    await delay(250);
    assert.ok(await evaluate(clean));
    await choose("Провери исход одјаве");
    await check(() => commands().at(-2) === "GET logout-status");
    assert.deepEqual(commands(), ["POST release","POST logout","GET logout-status","GET logout-status"]);
    assert.ok(await evaluate(clean));
  });
  await scenario("A35 portal and successful logout navigate without a second warning", async () => {
    control.failRelease = false;
    control.success = true;
    for (const signingOut of [false, true]) {
      await open();
      await edit();
      await press(signingOut ? logout : 'a[aria-label="Почетни мени"]');
      await discard();
      await wait("location.href === 'http://localhost:5100/" + (signingOut ? "login" : "") + "'", "portal URL");
      assert.deepEqual(commands(), signingOut ? ["POST release", "POST logout"] : ["POST release"]);
      assert.equal(control.prompts, 0);
    }
    control.success = false;
  });
  await scenario("A36 shared layout without PGI handlers preserves default logout", async () => {
    control.shared = true;
    reset();
    await send("Page.navigate", { url: "http://127.0.0.1:" + port + base + prep + "?shared" });
    await ready("header li:last-child button");
    assert.equal(await evaluate("document.querySelector('aside a').href"), "http://localhost:5100/");
    await press("header li:last-child button");
    await check(() => commands().length === 2);
    assert.deepEqual(commands(), ["POST logout", "POST logout"]);
    assert.equal(control.calls.filter(op => op === "POST renew_access").length, 1);
    control.shared = false;
  });
  await scenario("E.3.3.B temporary outage hides draft and restores the first navigation intent", async () => {
    await open();
    await edit();
    await press(day);
    await dialog();
    control.authStatus = 503;
    await evaluate('window.dispatchEvent(new Event("focus"))');
    await wait('document.querySelector("#pgi-auth-title") && !document.querySelector("[data-monthly-preparation], dialog[open]")', "locked view");
    await wait('document.activeElement?.getAttribute("aria-labelledby") === "pgi-auth-title"', "focus moved into locked view");
    assert.equal(await evaluate(`(() => {
      const panel = document.querySelector("main[aria-labelledby=pgi-auth-title] section");
      const rect = panel.getBoundingClientRect();
      return Math.abs(rect.left + rect.width / 2 - innerWidth / 2) < 1 &&
        panel.querySelector("button").getBoundingClientRect().height >= 48 &&
        Boolean(panel.querySelector('[aria-hidden="true"] svg'));
    })()`), true);
    const { nodes } = await send("Accessibility.getFullAXTree");
    const accessibleNames = nodes.filter(node => !node.ignored).map(node => node.name?.value);
    assert.ok(accessibleNames.includes("Провери пријаву"));
    assert.ok(!accessibleNames.some(name => /Сачувај измене|Заврши измене|Локално измењених поља/.test(name ?? "")));
    await evaluate(`(() => {
      for (const key of ["s", "S", "Enter", "Escape"]) {
        window.dispatchEvent(new KeyboardEvent("keydown", { key, ctrlKey: true, metaKey: true, bubbles: true }));
      }
      document.querySelector('[data-action="save"]')?.click();
      document.querySelector('[data-action="finish"]')?.click();
    })()`);
    for (const modifiers of [0, 8, 0]) {
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", modifiers });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", modifiers });
      assert.equal(await evaluate("Boolean(document.activeElement?.closest('[hidden], [inert], dialog'))"), false);
    }
    assert.equal(await evaluate("[localStorage, sessionStorage].some(s => Object.values(s).some(v => v.includes('01:30')))"), false);
    assert.deepEqual(commands(), []);
    await go("/pogonski");
    control.authStatus = null;
    await choose("Провери пријаву");
    await dialog();
    await stay();
    await ready(save);
    assert.equal(await evaluate(el(input) + ".value"), "01:30");
    assert.deepEqual(commands(), []);
    await press(day);
    await accept();
    await at("/dnevni");
    assert.deepEqual(commands(), ["POST izmene", "POST release"]);
  });
  for (const [field, value] of [["userId", 102], ["profileId", 999], ["commissionId", 4], ["roles", []], ["profileStatus", 403], ["profileStatus", 409]]) {
    await scenario("E.3.3.B invalidates prior draft on change of " + field, async () => {
      await open();
      await edit();
      control.authStatus = 503;
      await evaluate('window.dispatchEvent(new Event("focus"))');
      await wait('document.querySelector("#pgi-auth-title") && !document.querySelector("[data-monthly-preparation]")', "locked view");
      control.authStatus = null;
      control[field] = value;
      await choose("Провери пријаву");
      await wait('document.querySelector("#pgi-auth-title")?.textContent === "Сесија припреме је завршена"', "terminal view");
      await wait("window.testClient.getQueryCache().getAll().length === 0", "prior identity cache cleared");
      assert.deepEqual(commands(), []);
      delete control[field];
    });
  }
  await scenario("E.3.3.B expired lease preserves draft until explicit acquire", async () => {
    await open();
    await edit();
    control.authStatus = 503;
    await evaluate('window.dispatchEvent(new Event("focus"))');
    await wait('document.querySelector("#pgi-auth-title") && !document.querySelector("[data-monthly-preparation]")', "locked view");
    await evaluate('(() => { const now = Date.now; Date.now = () => now() + 6 * 60_000; })()');
    assert.equal(control.calls.filter(op => op === "POST lock").length, 1);
    assert.deepEqual(commands(), []);
    control.authStatus = null;
    control.expireLease = true;
    await choose("Провери пријаву");
    await wait("document.body.textContent.includes('Закључавање више не важи')", "lost lease");
    assert.equal(await evaluate("Boolean(" + el(save) + ")"), false);
    assert.equal(control.calls.filter(op => op === "POST lock").length, 1);
    assert.deepEqual(commands(), []);
    control.expireLease = false;
    await choose("Поново преузми закључавање");
    await ready(save);
    assert.equal(await evaluate(el(input) + ".value"), "01:30");
    assert.equal(control.calls.filter(op => op === "POST lock").length, 2);
    await press(day);
    await discard();
    await at("/dnevni");
  });
  await scenario("E.3.3.B definitive renewal rejection removes the prior draft", async () => {
    await open();
    await edit();
    control.authStatus = 401;
    control.renewStatus = 401;
    await evaluate('window.dispatchEvent(new Event("focus"))');
    await wait('document.querySelector("#pgi-auth-title")?.textContent === "Сесија припреме је завршена"', "definitive rejection");
    assert.equal(await evaluate("Boolean(document.querySelector('[data-monthly-preparation], dialog[open]'))"), false);
    assert.deepEqual(commands(), []);
    control.authStatus = null;
    control.renewStatus = null;
  });
  await scenario("E.3.3.B unknown SAVE survives auth outage without replay", async () => {
    await open();
    await edit();
    control.hold = "POST izmene";
    await press(save);
    await check(() => Boolean(control.resume));
    control.authStatus = 503;
    control.unknown = true;
    control.resume();
    await ready("#pgi-auth-title");
    assert.equal(await evaluate("Boolean(document.querySelector('dialog[open]'))"), false);
    assert.deepEqual(commands(), ["POST izmene"]);
    control.authStatus = null;
    control.unknown = false;
    await choose("Провери пријаву");
    await dialog();
    assert.equal(await evaluate("document.querySelector('dialog').textContent.includes('Исход чувања није потврђен')"), true);
    await choose("Одбаци нацрт и прихвати тренутне податке");
    await press(day);
    await at("/dnevni");
    assert.deepEqual(commands(), ["POST izmene", "POST release"]);
  });
  await scenario("E.3.3.B re-acquire detects changed originals after auth outage", async () => {
    await open();
    await edit();
    control.authStatus = 503;
    await evaluate('window.dispatchEvent(new Event("focus"))');
    await ready("#pgi-auth-title");
    control.authStatus = null;
    control.expireLease = true;
    await choose("Провери пријаву");
    await wait("document.body.textContent.includes('Закључавање више не важи')", "lost lease");
    control.expireLease = false;
    control.databaseDuration = "01:09";
    await choose("Поново преузми закључавање");
    await dialog();
    await wait("document.querySelector('dialog')?.textContent.includes('01:09')", "fresh original in conflict");
    assert.equal(await evaluate("Boolean(" + el(save) + ")"), false);
    assert.equal(commands().includes("POST izmene"), false);
    control.authStatus = 503;
    await evaluate('void window.testAccess.check()');
    await ready('#pgi-auth-title');
    assert.equal(await evaluate("Boolean(document.querySelector('dialog[open], [data-monthly-preparation]'))"), false);
    delete control.authStatus;
    await choose("Провери пријаву");
    await dialog();
    await wait("document.querySelector('dialog')?.textContent.includes('01:09')", "restored conflict with fresh original");
    await choose("ПРИХВАТИ ВРЕДНОСТ ИЗ БАЗЕ");
    await press(day);
    await at("/dnevni");
    delete control.databaseDuration;
  });
  await scenario("E.3.3.B B28 another lease owner blocks editing and preserves the draft", async () => {
    await open();
    await edit();
    control.expireLease = true;
    await evaluate('window.dispatchEvent(new Event("focus"))');
    await wait("document.body.textContent.includes('Закључавање више не важи')", "lost lease");
    delete control.expireLease;
    control.otherOwner = true;
    try {
      await choose("Поново преузми закључавање");
      await wait("document.body.textContent.includes('Закључавање је тренутно заузето')", "other owner blocks acquire");
      assert.equal(await evaluate("Boolean(" + el(save) + ")"), false);
      assert.equal(await evaluate("document.body.textContent.includes('Локално измењених поља: 1')"), true);
      assert.equal(commands().includes("POST izmene"), false);
    } finally {
      delete control.otherOwner;
    }
    await press(day);
    await discard();
    await at("/dnevni");
  });
  await scenario("E.3.3.B B31 existing unknown SAVE keeps its operation reference and blocks a second POST", async () => {
    await open();
    await edit();
    control.unknown = true;
    const operation = "12345678-1234-1234-1234-123456789abc";
    control.unknownOperationId = operation;
    await press(save);
    await wait(`document.querySelector('dialog')?.textContent.includes('${operation}')`, "unknown operation reference");
    control.authStatus = 503;
    await evaluate('void window.testAccess.check()');
    await ready('#pgi-auth-title');
    delete control.authStatus;
    await choose("Провери пријаву");
    await wait(`document.querySelector('dialog')?.textContent.includes('${operation}')`, "restored operation reference");
    assert.equal(await evaluate("Boolean(" + el(save) + ")"), false);
    assert.deepEqual(commands(), ["POST izmene"]);
    delete control.unknown;
    delete control.unknownOperationId;
    await choose("Одбаци нацрт и прихвати тренутне податке");
    await press(day);
    await at("/dnevni");
  });
  await scenario("E.3.3.B B23 mixed central and profile identities stay quarantined", async () => {
    await open();
    await edit();
    control.profileUserId = 102;
    await evaluate('window.dispatchEvent(new Event("focus"))');
    await ready("#pgi-auth-title");
    assert.equal(await evaluate("Boolean(document.querySelector('[data-monthly-preparation], dialog[open]'))"), false);
    assert.deepEqual(commands(), []);
    delete control.profileUserId;
    await choose("Провери пријаву");
    await ready(save);
    assert.equal(await evaluate(el(input) + ".value"), "01:30");
    await press(day);
    await discard();
    await at("/dnevni");
  });
  await scenario("E.3.3.B late SAVE cannot restore the discarded identity", async () => {
    await open();
    await edit();
    control.hold = "POST izmene";
    await press(save);
    await check(() => Boolean(control.resume));
    control.userId = 102;
    await evaluate('void window.testAccess.check()');
    await wait('document.querySelector("#pgi-auth-title")?.textContent === "Сесија припреме је завршена"', "terminal identity");
    control.resume();
    await wait("window.testClient.getQueryCache().getAll().length === 0", "discarded identity cache");
    assert.deepEqual(commands(), ["POST izmene"]);
    await open();
    assert.equal(await evaluate("Boolean(document.querySelector('dialog[open]'))"), false);
    delete control.userId;
  });
  await scenario("E.3.3.B unknown RELEASE survives an authentication outage", async () => {
    await open();
    await edit(false);
    control.hold = "POST release";
    await press('[data-action="finish"]');
    await check(() => Boolean(control.resume));
    control.authStatus = 503;
    await evaluate('void window.testAccess.check()');
    await ready("#pgi-auth-title");
    control.failRelease = true;
    control.resume();
    assert.deepEqual(commands(), ["POST release"]);
    delete control.authStatus;
    await choose("Провери пријаву");
    await wait("document.body.textContent.includes('Ослобађање закључавања није потврђено')", "unknown release");
    assert.deepEqual(commands(), ["POST release"]);
    delete control.failRelease;
    await press('[data-action="finish"]');
    await ready(start);
    assert.deepEqual(commands(), ["POST release", "POST release"]);
  });
  for (const op of ["POST lock", "PUT heartbeat", "GET priprema"]) {
    await scenario("E.3.3.B discarded identity ignores delayed " + op, async () => {
      await open();
      reset();
      if (op === "PUT heartbeat") await edit(false);
      control.deliverReply = null;
      control.delayReply = op;
      if (op === "POST lock") await press(start);
      if (op === "PUT heartbeat") await evaluate('window.dispatchEvent(new Event("focus"))');
      if (op === "GET priprema") await evaluate("void window.testClient.invalidateQueries()");
      await check(() => Boolean(control.deliverReply));
      control.userId = 102;
      await evaluate('void window.testAccess.check()');
      await wait('document.querySelector("#pgi-auth-title")?.textContent === "Сесија припреме је завршена"', "terminal identity");
      control.deliverReply();
      await wait("window.testClient.getQueryCache().getAll().length === 0", "cache cleared after identity change");
      assert.equal(await evaluate("Boolean(document.querySelector('[data-monthly-preparation], dialog[open]'))"), false);
      if (op !== "GET priprema") assert.equal(control.calls.filter(call => call === op).length, 1);
      assert.deepEqual(commands(), []);
      delete control.userId;
    });
  }
  await scenario("E.3.3.B unknown LOGOUT isolates the workspace during an authentication outage", async () => {
    await open();
    reset();
    control.hold = "POST logout";
    await press(logout);
    await check(() => Boolean(control.resume));
    control.authStatus = 503;
    control.logoutStatus = "unknown";
    control.resume();
    await evaluate('window.dispatchEvent(new Event("focus"))');
    await wait("document.body.textContent.includes('Провери исход одјаве')", "unknown logout");
    assert.equal(await evaluate("Boolean(document.querySelector('[data-monthly-preparation], dialog[open]'))"), false);
    assert.equal(await evaluate("window.logoutPosts"), 1);
    assert.equal(control.calls.includes("POST renew_access"), false);
    delete control.authStatus;
    delete control.logoutStatus;
  });
  await scenario("E.3.3.B B37 previous authentication generation cannot overwrite the next one", async () => {
    await open();
    control.delayReply = "GET komisije";
    control.deliverReply = null;
    await evaluate('void window.testAccess.check()');
    await check(() => Boolean(control.deliverReply));
    control.userId = 102;
    await evaluate('window.testAccess.stop(); window.testAccess.start()');
    await wait('window.testAccess.current().identity?.startsWith("102:")', "new identity confirmed");
    control.deliverReply();
    assert.equal(await evaluate('window.testAccess.current().identity?.startsWith("102:")'), true);
    delete control.userId;
  });
  for (const op of ["GET priprema", "POST lock", "POST izmene"]) {
    await scenario("E.3.3.B bound ABA request rejected for " + op, async () => {
      await open();
      if (op === "POST izmene") await edit();
      reset();
      const rejected = control.rejectedBindings ?? 0;
      control.bindingMismatch = op;
      if (op === "GET priprema") await evaluate("void window.testClient.invalidateQueries()");
      if (op === "POST lock") await press(start);
      if (op === "POST izmene") await press(save);
      await check(() => control.rejectedBindings === rejected + 1);
      await ready("#pgi-auth-title");
      await check(() => Boolean(control.deliverReply));
      assert.equal(await evaluate("Boolean(document.querySelector('[data-monthly-preparation]'))"), false);
      if (op !== "GET priprema") assert.equal(control.calls.filter(call => call === op).length, 1);
      assert.equal(await evaluate("window.testClient.getQueryCache().getAll().some(q => JSON.stringify(q.state.data)?.includes('synthetic-B-private'))"), false);
      assert.equal(await evaluate("document.body.textContent.includes('synthetic-B-private')"), false);
      control.deliverReply();
      await ready(op === "POST izmene" ? save : start);
      if (op === "POST izmene") {
        assert.equal(await evaluate(el(input) + ".value"), "01:30");
        await press(day);
        await discard();
        await at("/dnevni");
      }
    });
  }
  await scenario("E.3.3.B auth renewal completes under a different identity", async () => {
    await open();
    await edit();
    reset();
    control.authStatus = 401;
    control.delayReply = "POST renew_access";
    control.deliverReply = null;
    await evaluate('void window.testAccess.check()');
    await check(() => Boolean(control.deliverReply));
    delete control.authStatus;
    control.userId = 102;
    control.deliverReply();
    await wait('document.querySelector("#pgi-auth-title")?.textContent === "Сесија припреме је завршена"', "renewal changed identity");
    await wait("window.testClient.getQueryCache().getAll().length === 0", "old cache cleared after renewal");
    assert.deepEqual(commands(), []);
    assert.equal(control.calls.filter(call => call === "POST renew_access").length, 1);
    delete control.userId;
  });
  await scenario("E.3.3.B legacy backend keeps the business transport disabled", async () => {
    reset();
    control.legacyBackend = true;
    await send("Page.navigate", { url: "http://127.0.0.1:" + port + base + prep });
    await wait("document.body.textContent.includes('Верзије апликације и сервера за припрему нису усклађене')", "binding capability missing");
    assert.ok(control.calls.every(op => ["GET get_user_by_token", "GET komisije"].includes(op)));
    delete control.legacyBackend;
  });
  await scenario("E.3.3.B B10 B38 one auth check and reload warning while quarantined", async () => {
    await open();
    await edit();
    control.authStatus = 503;
    await evaluate('void window.testAccess.check()');
    await ready('#pgi-auth-title');
    const checkButton = '[aria-labelledby="pgi-auth-title"] button:enabled';
    await ready(checkButton);
    control.deliverReply = null;
    control.delayReply = "GET get_user_by_token";
    const before = control.calls.filter(op => op === "GET get_user_by_token").length;
    await evaluate(`(() => { const button = ${el(checkButton)}; button.click(); button.click(); button.click(); })()`);
    await check(() => Boolean(control.deliverReply));
    assert.equal(control.calls.filter(op => op === "GET get_user_by_token").length, before + 1);
    control.deliverReply();
    await ready(checkButton);
    await send("Page.reload");
    await check(() => control.prompts > 0);
    assert.deepEqual(commands(), []);
    control.prompts = 0;
    delete control.authStatus;
    await choose("Провери пријаву");
    await ready(save);
    await press(day);
    await discard();
    await at("/dnevni");
  });
  await scenario("Monthly report commission selection propagates to lists, details and bound PDF", async () => {
    await open("/");
    await ready('select[aria-label="Комисија"]');
    control.reportRequests = [];
    await evaluate(`(() => {
      const field = document.querySelector('select[aria-label="Комисија"]');
      field.value = "4";
      field.dispatchEvent(new Event("change", { bubbles: true }));
    })()`);
    await check(() => control.reportRequests.filter(r => r.komisija === "4").length >= 4);
    control.reportPDFRequests = [];
    // Keep the synthetic PDF in a mock tab while exercising the actual
    // dashboard click, authenticated transport and identity checks.
    await evaluate(`(() => {
      window.originalReportOpen = window.open;
      window.reportPDFUrl = null;
      window.open = () => {
        const tab = { closed: false, opener: null, document: { title: "", body: {} },
          location: { replace(url) { window.reportPDFUrl = url; tab.closed = true; } },
          close() { tab.closed = true; } };
        return tab;
      };
    })()`);
    try {
      await choose("📄 PDF");
      await wait("window.reportPDFUrl?.startsWith('blob:')", "bound report PDF");
      assert.deepEqual(control.reportPDFRequests, [{ komisija: "4", expected: String(control.userId ?? 101) }]);
    } finally {
      await evaluate("window.open = window.originalReportOpen");
    }
    await ready('a[href*="/mesecni/t1"][href*="komisija=4"]');
    await press('a[href*="/mesecni/t1"][href*="komisija=4"]');
    await at("/mesecni/t1");
    await check(() => control.reportRequests.filter(r => r.komisija === "4").length >= 5);
  });
  await scenario("Monthly report effective values, consistent selects and no duration summary", async () => {
    control.commissionReportData = true;
    try {
      await open("/?month=7&year=2099&komisija=4");
      await wait("document.body.textContent.includes('Nova vrsta')", "effective type legend");
      await ready('select option[value="2099"]');
      assert.equal(await evaluate(`(() => {
        const commission = document.querySelector('select[aria-label="Комисија"]');
        const year = document.querySelector('select:has(option[value="2099"])');
        const month = [...document.querySelectorAll('select')].find(s => s.options.length === 12);
        const style = s => ["height", "padding", "borderRadius", "backgroundColor", "fontSize"].map(k => getComputedStyle(s)[k]).join("|");
        return style(commission) === style(year) && style(commission) === style(month);
      })()`), true);
      control.reportRequests = [];
      await open("/mesecni/t1?month=7&year=2099&komisija=4");
      await wait("[...document.querySelectorAll('[role=table] section [role=row] span')].some(e => e.textContent === '00:00')", "DV zero correction");
      assert.equal(await evaluate("document.body.textContent.includes('DV: 00:00') || [...document.querySelectorAll('[role=table] section [role=row] span')].some(e => e.textContent === '01:00')"), false);
      assert.equal(await evaluate("document.querySelector('[data-duration-state]') === null && !document.body.textContent.includes('Укупно трајање ставки')"), true);
      assert.equal(control.reportRequests.filter(r => r.tipd === 1 && r.komisija === "4" && r.start === "01.07.2099").length, 1);
      const calls = control.reportRequests.length;
      await go("/mesecni/t1?month=7&year=2099&komisija=4&page=2");
      await delay(300);
      assert.equal(control.reportRequests.length, calls);
      await go("/mesecni/t1?month=7&year=2099&komisija=4&funp=TR");
      await wait("document.body.textContent.includes('Ни један месечни Т1')", "empty T1 filter");
      assert.ok(control.reportRequests.some(r => r.fup === "TR"));
      await open("/mesecni/t2?month=7&year=2099&komisija=3");
      await wait("document.body.textContent.includes('Uključeno')", "VN effective type");
      await wait("[...document.querySelectorAll('[role=table] section [role=row] span')].some(e => e.textContent === '02:30')", "VN effective duration");
      assert.equal(await evaluate("document.body.textContent.includes('VN: 02:30') || [...document.querySelectorAll('[role=table] section [role=row] span')].some(e => e.textContent === '01:00')"), false);
      assert.equal(await evaluate("document.querySelector('[data-duration-state]') === null"), true);
      await open("/mesecni/t3?month=7&year=2099&komisija=0");
      await wait("document.body.textContent.includes('Ни један месечни Т3')", "empty T3");
      assert.equal(await evaluate("document.querySelector('[data-duration-state]') === null"), true);
    } finally {
      delete control.commissionReportData;
    }
  });
  await scenario("Monthly report groups physical rows by full event key", async () => {
    control.groupedReportData = true;
    try {
      for (const point of [1, 2, 3]) {
        await open(`/mesecni/t${point}?month=7&year=2099&komisija=0`);
        await wait("document.querySelectorAll('[data-report-event-description]').length === 3", "three distinct event descriptions");
        const layout = await evaluate(`(() => {
          const body = document.querySelector('[role=table] section');
          const children = [...body.children];
          return {
            order: children.map(e => e.hasAttribute('data-report-event-description') ? 'text' : e.firstElementChild.textContent),
            descriptions: children.filter(e => e.hasAttribute('data-report-event-description')).map(e => e.textContent),
            fullWidth: children.filter(e => e.hasAttribute('data-report-event-description')).every(e =>
              Math.abs(e.getBoundingClientRect().right - body.getBoundingClientRect().right) < 1 &&
              e.getBoundingClientRect().width >= body.getBoundingClientRect().width - 21),
          };
        })()`);
        assert.deepEqual(layout.order, ["1", "2", "text", "3", "text", "4", "text"]);
        assert.deepEqual(layout.descriptions, Array(3).fill("Zajednički tekst"));
        assert.equal(layout.fullWidth, true);
      }
      control.reportRequests = [];
      await open("/mesecni/t1?month=7&year=2099&komisija=0&testPaged=1&page=1");
      await ready('[role=table] footer button:not(:disabled)');
      assert.equal(await evaluate("document.body.textContent.includes('Почетак') && !document.body.textContent.includes('Почетна')"), true);
      await wait("document.querySelectorAll('[role=table] section [role=row]').length === 5", "first page physical rows");
      assert.equal(await evaluate("document.querySelectorAll('[data-report-event-description]').length"), 0);
      assert.ok(control.reportRequests.some(r => r.path === "/mesecnip" && r.page === "2"));
      assert.ok(control.reportRequests.every(r => r.path === "/mesecnip"));
      await choose("Следећа");
      await wait("document.querySelectorAll('[data-report-event-description]').length === 2", "last items on second page");
      assert.deepEqual(await evaluate("[...document.querySelectorAll('[data-report-event-description]')].map(e=>e.textContent)"), ["Duga grupa", "Zasebna grupa"]);
      assert.equal(await evaluate("document.querySelectorAll('[role=table] section [role=row]').length"), 2);
      await choose("Претходна");
      await wait("document.querySelectorAll('[role=table] section [role=row]').length === 5", "return to first page");
      assert.equal(await evaluate("document.querySelectorAll('[data-report-event-description]').length"), 0);
    } finally {
      delete control.groupedReportData;
    }
  });
  await scenario("Monthly report back preserves current context and all commissions shows originals", async () => {
    control.unionReportData = true;
    try {
      await open("/?month=7&year=2099&komisija=0");
      await wait("document.body.textContent.includes('Original A') && document.body.textContent.includes('Original B')", "original chart types");
      assert.equal(await evaluate("document.body.textContent.includes('Corrected') || document.body.textContent.includes('Not selected')"), false);
      for (const point of [1, 2, 3, 4]) {
        await open(`/mesecni/t${point}?month=7&year=2099&komisija=0`);
        const back = "[...document.querySelectorAll('a')].find(a=>a.textContent.trim()==='Назад')";
        await wait("Boolean(" + back + ")", "Назад link");
        if (point <= 3) {
          await wait("document.querySelectorAll('[role=table] section [role=row]').length === 2", "two physical rows, each once");
          assert.equal(await evaluate("document.body.textContent.includes('Почетак') && !document.body.textContent.includes('Почетна')"), true);
          assert.equal(await evaluate("document.body.textContent.includes('Original A') && document.body.textContent.includes('Original B')"), true);
          assert.equal(await evaluate("document.body.textContent.includes('01:20') && document.body.textContent.includes('02:10') && !document.body.textContent.includes('Corrected')"), true);
        }
        // Use the live detail selection, even after a period change.
        await go(`/mesecni/t${point}?month=6&year=2020&komisija=3`);
        await wait(`new URL((${back}).href).searchParams.get('month') === '6'`, "updated back link");
        await evaluate(back + ".click()");
        await wait("location.pathname === " + JSON.stringify(base) + " || location.pathname === " + JSON.stringify(base + "/"), "monthly dashboard");
        assert.equal(await evaluate("new URLSearchParams(location.search).get('month') === '6' && new URLSearchParams(location.search).get('year') === '2020' && new URLSearchParams(location.search).get('komisija') === '3'"), true);
      }
    } finally {
      delete control.unionReportData;
    }
  });
  await scenario("Daily and operational report back preserves selected date and RDC", async () => {
    control.layoutReportData = true;
    try {
      for (const family of ["dnevni", "pogonski"]) {
        for (const point of [1, 2, 3, 4]) {
          await open(`/${family}?day=05.07.2026&mrcId=7`);
          const detail = `main a[href*="/${family}/t${point}?"]`;
          await ready(detail);
          await click(detail);
          await at(`/${family}/t${point}`);
          const back = "[...document.querySelectorAll('main a')].find(a => a.textContent.trim() === 'Назад')";
          await wait("Boolean(" + back + ")", "daily/operational back link");
          const initial = await evaluate(`new URL((${back}).href).searchParams.toString()`);
          assert.deepEqual(Object.fromEntries(new URLSearchParams(initial)), { day: "05.07.2026", mrcId: "7" });
          // Change the live detail selection and ensure detail-only parameters are not sent back.
          await go(`/${family}/t${point}?day=06.07.2026&mrcId=9&funp=DV&page=2`);
          await wait(`new URL((${back}).href).searchParams.get('mrcId') === '9'`, "updated back link");
          await evaluate(back + ".click()");
          await at("/" + family);
          const returned = await evaluate("location.search");
          assert.deepEqual(Object.fromEntries(new URLSearchParams(returned)), { day: "06.07.2026", mrcId: "9" });
          await wait("document.querySelector('main input[type=date]')?.value === '2026-07-06' && document.querySelector('main select')?.value === '9'", "dashboard date and RDC");
        }
      }
    } finally {
      delete control.layoutReportData;
    }
  });
  await scenario("Monthly report compact layout aligns all headers and rows at multiple sizes", async () => {
    control.layoutReportData = true;
    const sizes = [{ width: 1440, height: 900 }, { width: 1024, height: 768 }, { width: 420, height: 800 }];
    const screenshot = async name => {
      if (!process.env.PGI_REPORT_SCREENSHOTS) return;
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(join(process.env.PGI_REPORT_SCREENSHOTS, name + ".png"), Buffer.from(data, "base64"));
    };
    const theme = async dark => {
      const current = await evaluate("document.documentElement.classList.contains('dark-mode')");
      if (current !== dark) {
        await evaluate("document.querySelector('body header li:first-child button').click()");
      }
      await wait(`document.documentElement.classList.contains("${dark ? "dark-mode" : "light-mode"}") && !document.documentElement.classList.contains("${dark ? "light-mode" : "dark-mode"}")`, "settled theme");
      await delay(350);
    };
    try {
      await open("/?month=7&year=2099&komisija=0");
      // K03 deliberately opens DevTools; its persisted preference can obscure
      // the report footer in subsequent scenarios. Start with the panel closed.
      const closeDevtools = 'button[aria-label="Close Tanstack query devtools"]';
      const openDevtools = 'button[aria-label="Open Tanstack query devtools"]';
      await ready(openDevtools + ", " + closeDevtools);
      if (await evaluate("Boolean(" + el(closeDevtools) + ")")) {
        await press(closeDevtools);
        t.diagnostic("Closed developer panel persisted by an earlier scenario");
      }
      await ready(openDevtools);
      await wait(`!document.querySelector('${closeDevtools}') || document.querySelector('${closeDevtools}').getBoundingClientRect().top >= innerHeight`, "closed developer panel");
      await wait("document.body.textContent.includes('Демонстрациона врста догађаја')", "dashboard data");
      for (const size of sizes) {
        await send("Emulation.setDeviceMetricsOverride", { ...size, deviceScaleFactor: 1, mobile: false });
        for (const dark of [false, true]) {
          await theme(dark);
          await delay(120);
          assert.equal(await evaluate("document.querySelector('main').scrollWidth <= document.querySelector('main').clientWidth + 2"), true, "dashboard horizontal overflow");
          if (size.width === 1440) await screenshot("dashboard-" + (dark ? "dark" : "light"));
        }
      }
      // All three dashboard pages use the same compact PGI presentation.
      for (const route of ["/dnevni", "/pogonski"]) {
        await open(route + "?day=05.07.2026&mrcId=1");
        await wait("document.body.textContent.includes('APU Uspešno') && document.body.textContent.includes('Ispad')", "daily/operational chart data");
        await ready('main select');
        for (const size of sizes) {
          await send("Emulation.setDeviceMetricsOverride", { ...size, deviceScaleFactor: 1, mobile: false });
          for (const dark of [false, true]) {
            await theme(dark);
            const dashboard = await evaluate(`(() => {
              const main = document.querySelector('main');
              const title = main.querySelector('h1');
              const chart = main.querySelector('.recharts-wrapper');
              const details = [...main.querySelectorAll('a')].filter(a => a.textContent.trim() === 'Детаљи');
              return { overflow: main.scrollWidth > main.clientWidth + 2,
                titleSize: parseFloat(getComputedStyle(title).fontSize),
                chartHeight: chart.getBoundingClientRect().height,
                detailCount: details.length,
                controlSize: parseFloat(getComputedStyle(main.querySelector('select')).fontSize),
                dateSize: parseFloat(getComputedStyle(main.querySelector('input[type=date]')).fontSize) };
            })()`);
            assert.equal(dashboard.overflow, false, JSON.stringify({ route, size, dark, dashboard }));
            assert.ok(dashboard.titleSize <= 20);
            assert.equal(dashboard.chartHeight, 220);
            assert.equal(dashboard.detailCount, 4);
            assert.equal(dashboard.controlSize, dashboard.dateSize);
            if (size.width === 1440) await screenshot(route.slice(1) + "-" + (dark ? "dark" : "light"));
          }
        }
      }
      // Compare actual computed preparation typography before opening report pages.
      await open();
      await ready('table[aria-label="Подаци за тачку Т1"] td');
      const reference = await evaluate(`(() => {
        const cell = getComputedStyle(document.querySelector('table[aria-label] td'));
        const header = getComputedStyle(document.querySelector('table[aria-label] th'));
        return { font: cell.fontSize, line: cell.lineHeight, weight: cell.fontWeight, headerWeight: header.fontWeight };
      })()`);
      control.layoutDetailData = true;
      for (const family of ["mesecni", "dnevni", "pogonski"]) {
        for (const point of [1, 2, 3, 4]) {
          const variants = family === "mesecni" || family === "dnevni" && point < 4 ? [false, true] : [false];
          for (const paged of variants) {
            const context = family === "mesecni" ? "month=7&year=2099&komisija=0" : "day=05.07.2026&mrcId=1";
            await open(`/${family}/t${point}?${context}${paged ? "&testPaged=1&page=1" : ""}`);
            await wait("document.querySelectorAll('[role=table] section [role=row]').length === " + (paged ? 5 : 6), "report rows");
            for (const size of sizes) {
              await send("Emulation.setDeviceMetricsOverride", { ...size, deviceScaleFactor: 1, mobile: false });
              for (const dark of [false, true]) {
                await theme(dark);
                const result = await evaluate(`(() => {
                  const scroll = document.querySelector('[data-monthly-report-table]');
                  const table = scroll.querySelector('[role=table]');
                  const head = table.querySelector('header');
                  const rows = [...table.querySelectorAll(':scope > section > [role=row]')];
                  const main = document.querySelector('main');
                  const title = main.querySelector('h1');
                  const controls = title.parentElement;
                  const back = [...document.querySelectorAll('a')].find(a => a.textContent.trim() === 'Назад');
                  const footer = table.querySelector('footer:has(button)');
                  const descriptions = [...table.querySelectorAll('[data-report-event-description]')];
                  const first = descriptions[0];
                  const css = getComputedStyle(head);
                  const rowStyle = getComputedStyle(rows[0].querySelector('span'));
                  const descStyle = getComputedStyle(first);
                  const aligned = () => rows.every(row => {
                    const rowCSS = getComputedStyle(row);
                    return row.children.length === head.children.length &&
                      css.gridTemplateColumns === rowCSS.gridTemplateColumns &&
                      css.paddingLeft === rowCSS.paddingLeft && css.paddingRight === rowCSS.paddingRight &&
                      [...head.children].every((cell, i) => {
                        const a = cell.getBoundingClientRect(), b = row.children[i].getBoundingClientRect();
                        return Math.abs(a.left - b.left) < 1 && Math.abs(a.width - b.width) < 1;
                      });
                  });
                  scroll.scrollTop = 0;
                  scroll.scrollLeft = 0;
                  const top = head.getBoundingClientRect().top;
                  const titleTop = title.getBoundingClientRect().top;
                  const controlsTop = controls.getBoundingClientRect().top;
                  const backTop = back?.getBoundingClientRect().top;
                  const gap = scroll.getBoundingClientRect().top - controls.getBoundingClientRect().bottom;
                  const backPosition = Boolean(back && back.getBoundingClientRect().bottom <= titleTop && Math.abs(back.getBoundingClientRect().left - title.getBoundingClientRect().left) < 1);
                  const firstTop = rows[0].getBoundingClientRect().top;
                  const rowPosition = aligned();
                  const maxScroll = scroll.scrollHeight - scroll.clientHeight;
                  scroll.scrollTop = maxScroll / 2;
                  scroll.scrollLeft = scroll.scrollWidth;
                  const middle = scroll.scrollTop;
                  const footerVisible = !footer || [...footer.querySelectorAll('button')].every(button => {
                    const a = button.getBoundingClientRect(), b = scroll.getBoundingClientRect();
                    return a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top && a.bottom <= b.bottom + 1;
                  });
                  const fixed = Math.abs(head.getBoundingClientRect().top - top) <= 2 &&
                    title.getBoundingClientRect().top === titleTop &&
                    controls.getBoundingClientRect().top === controlsTop &&
                    back?.getBoundingClientRect().top === backTop;
                  const moved = rows[0].getBoundingClientRect().top < firstTop;
                  const horizontalAligned = aligned();
                  scroll.scrollTop = maxScroll;
                  const last = descriptions.at(-1).getBoundingClientRect(), frame = scroll.getBoundingClientRect();
                  const bottomVisible = last.bottom <= (footer?.getBoundingClientRect().top ?? frame.bottom) + 2;
                  scroll.scrollTop = 0;
                  scroll.scrollLeft = 0;
                  return { aligned: rowPosition && horizontalAligned, columns: head.children.length,
                    rowFont: rowStyle.fontSize, descFont: descStyle.fontSize,
                    rowLine: rowStyle.lineHeight, descLine: descStyle.lineHeight,
                    rowWeight: rowStyle.fontWeight, descWeight: descStyle.fontWeight, headerWeight: css.fontWeight,
                    separator: parseFloat(descStyle.borderBottomWidth), descriptions: descriptions.length,
                    maxScroll, middle, fixed, moved, footerVisible, bottomVisible,
                    hasFooter: Boolean(footer), hasBack: Boolean(back), gap, backPosition,
                    overflow: main.scrollWidth > main.clientWidth + 2 || main.scrollTop !== 0 };
                })()`);
                const label = JSON.stringify({ family, point, paged, size, dark, result });
                const expectedColumns = family === "mesecni" ? [9, 9, 10, 4] : family === "dnevni" ? [10, 9, 9, 2] : [9, 8, 8, 2];
                assert.equal(result.aligned, true, label);
                assert.equal(result.columns, expectedColumns[point - 1], label);
                assert.equal(result.hasBack, true, label);
                assert.equal(result.backPosition, true, label);
                assert.ok(Math.abs(result.gap - 12) < 1, label);
                assert.equal(result.overflow, false, label);
                assert.equal(result.rowFont, reference.font, label);
                assert.equal(result.descFont, reference.font, label);
                assert.equal(result.rowLine, reference.line, label);
                assert.equal(result.descLine, reference.line, label);
                assert.equal(result.rowWeight, reference.weight, label);
                assert.equal(result.descWeight, reference.weight, label);
                assert.equal(result.headerWeight, reference.headerWeight, label);
                assert.ok(result.separator >= 2, label);
                assert.equal(result.descriptions, family === "mesecni" && point < 4 ? (paged ? 2 : 3) : (paged ? 5 : 6), label);
                assert.ok(result.maxScroll > 0 && result.middle > 0 && result.fixed && result.moved, label);
                assert.equal(result.footerVisible, true, label);
                assert.equal(result.bottomVisible, true, label);
                if (paged || family !== "mesecni" && point === 4) assert.equal(result.hasFooter, true, label);
                if (!paged && size.width === 1440) await screenshot(`${family}-t${point}-${dark ? "dark" : "light"}`);
              }
            }
            if (family === "dnevni" && paged) {
              const next = '[role=table] footer button:not(:disabled)';
              const roundTrip = async () => {
                await click(next, { hitTest: true });
                await wait("document.querySelectorAll('[role=table] section [role=row]').length === 1", "daily second page");
                assert.equal(await evaluate("new URLSearchParams(location.search).get('page')"), "2");
                await check(() => control.dailyPageRequests.some(request => request.tipd === point && request.page === "2"));
                await click(next, { hitTest: true });
                await wait("document.querySelectorAll('[role=table] section [role=row]').length === 5", "daily first page");
                assert.equal(await evaluate("new URLSearchParams(location.search).get('page')"), "1");
                await check(() => control.dailyPageRequests.some(request => request.tipd === point && request.page === "1"));
              };
              control.dailyPageRequests = [];
              await roundTrip();
              if (point === 1) {
                // Reproduce the viewport geometry of overlay/hidden scrollbars.
                // DevTools can cover the button center, but its exposed area
                // must still support real pointer navigation.
                await evaluate("Object.assign(document.querySelector('[data-monthly-report-table]').style, {scrollbarWidth: 'none', scrollbarGutter: 'auto'})");
                try {
                  control.dailyPageRequests = [];
                  await roundTrip();
                } finally {
                  await evaluate("Object.assign(document.querySelector('[data-monthly-report-table]').style, {scrollbarWidth: '', scrollbarGutter: ''})");
                }
              }
            }
          }
        }
      }
    } finally {
      delete control.dailyPageRequests;
      delete control.layoutDetailData;
      delete control.layoutReportData;
      await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 850, deviceScaleFactor: 1, mobile: false });
      await theme(false);
    }
  });
  await scenario("91.8.C history tabs, paging, complete values and read-only access", async () => {
    await open();
    reset();
    const reportPoint = 'label:has(option[value="4"]):not(:has(option[value="5"])) select';
    for (const point of [1, 2, 3, 4]) {
      await ready(reportPoint);
      await evaluate(`(() => {
        const select = ${el(reportPoint)};
        select.value = "${point}";
        select.dispatchEvent(new Event("change", { bubbles: true }));
        document.documentElement.classList.toggle("dark-mode", ${point % 2 === 0});
      })()`);
      await ready(`table[aria-label="Подаци за тачку Т${point}"]`);
      await choose("Историја измена");
      await wait("document.querySelectorAll('dialog article').length === 20", "twenty operation groups");
      assert.equal(await evaluate("document.querySelectorAll('dialog [role=tab]').length"), point === 4 ? 1 : 2);
      assert.equal(await evaluate("document.querySelector('dialog').textContent.includes('Корисник није доступан') && document.querySelector('dialog').textContent.includes('Назив комисије није доступан')"), true);
      const color = await evaluate("getComputedStyle(document.querySelector('dialog article [data-new]')).backgroundColor");
      assert.equal(color, point % 2 === 0 ? "rgb(21, 53, 34)" : "rgb(240, 253, 244)");
      if (point === 1) {
        assert.equal(control.calls.includes("GET vrednosti"), false);
        await choose("Учитај пуне вредности");
        await wait("[...document.querySelectorAll('dialog pre')].some(x => x.textContent.startsWith('<b>историја</b>') && x.textContent.endsWith('Љ😀'.repeat(5000)))", "untruncated escaped CLOB");
        assert.equal(await evaluate("Boolean(document.querySelector('dialog pre b'))"), false);
        assert.equal(await evaluate("document.querySelector('dialog').textContent.includes('Празно (NULL)') && document.querySelector('dialog').textContent.includes('Празан текст')"), true);
        await evaluate("[...document.querySelectorAll('dialog button')].find(b => b.closest('section')?.textContent.includes('Избор комисије') && b.textContent === 'Учитај пуне вредности').click()");
        await wait("document.querySelector('dialog').textContent.includes('Један размак')", "literal space");
        await choose("Следећа страница");
        await wait("document.querySelectorAll('dialog article').length === 1 && document.querySelector('dialog').textContent.includes('Страница 2')", "next page");
        await choose("Претходна страница");
        await wait("document.querySelectorAll('dialog article').length === 20", "previous page");
      }
      if (point !== 4) {
        await choose("Историја ставке");
        await wait("document.querySelector('dialog article')?.textContent.includes('Опис ставке')", "physical item history");
        await evaluate("[...document.querySelectorAll('dialog button')].find(b => b.closest('section')?.textContent.includes('Врста догађаја') && b.textContent === 'Учитај пуне вредности').click()");
        await wait("[...document.querySelectorAll('dialog pre')].some(p => p.textContent === 'Плански рад') && [...document.querySelectorAll('dialog pre')].some(p => p.textContent === '13')", "resolved event type and missing-name fallback");
      }
      await choose("Затвори историју");
      await wait("!document.querySelector('dialog[open]')", "history closed");
    }
    assert.equal(control.calls.some(op => /^(POST lock|PUT heartbeat|POST release|POST izmene)$/.test(op)), false);
  });
  await scenario("91.8.C history preserves draft and rejects late previous identity data", async () => {
    await open();
    await edit();
    await choose("Историја измена");
    await wait("document.querySelectorAll('dialog article').length === 20", "history during edit");
    await choose("Затвори историју");
    assert.equal(await evaluate(el(input) + ".value"), "01:30");
    assert.deepEqual(commands(), []);
    control.deliverReply = null;
    control.delayReply = "GET istorija";
    await choose("Историја измена");
    await check(() => Boolean(control.deliverReply));
    control.userId = 102;
    await evaluate('void window.testAccess.check()');
    await wait('document.querySelector("#pgi-auth-title")?.textContent === "Сесија припреме је завршена"', "terminal identity");
    control.deliverReply();
    await wait("window.testClient.getQueryCache().getAll().length === 0", "old history cache removed");
    assert.equal(await evaluate("Boolean(document.querySelector('[data-monthly-preparation], dialog[open]'))"), false);
    assert.deepEqual(commands(), []);
    delete control.userId;
  });
  await scenario("A33 A34 native reload and close warning without RELEASE", async () => {
    await open();
    await edit();
    await send("Page.reload");
    await check(() => control.prompts === 1);
    await ready(save);
    await send("Page.close");
    await check(() => control.prompts === 2);
    assert.deepEqual(commands(), []);
  });
}
