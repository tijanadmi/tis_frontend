import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { build, createServer } from "vite";
import { connectBrowser, launchBrowser } from "./browser.mjs";

import { historyResponse, historyScenario } from "./monthlyHistory.mjs";
import { navigationScenarios } from "./monthlyPreparationNavigation.mjs";

const executable = process.env.PGI_TEST_BROWSER;
const root = fileURLToPath(new URL("../../apps/pogonski-izvestaj/", import.meta.url));
const base = "/pogonski-izvestaj";

test("PGI: duration alert preserves geometry and the first pointer click saves once", {
  skip: !executable, timeout: 90_000,
}, (t) => runPage(t, false));

// The complete scenario matrix includes 114 geometry/theme combinations.
test("PGI navigation and controlled logout", { skip: !executable, timeout: 300_000 },
  (t) => runPage(t, true));

test("K03 production PGI hides workspace and developer tools until logout confirmation",
  { skip: !executable, timeout: 120_000 }, t => runPage(t, true, true));

test("PGI monthly history report", { skip: !executable, timeout: 90_000 },
  t => runPage(t, true, false, true));

test("PGI monthly history report production fetches", { skip: !executable, timeout: 120_000 },
  t => runPage(t, true, true, true));

async function runPage(t, navigation, production = false, historyReport = false) {
  // Vite build can set NODE_ENV for subsequent dev scenarios in this process.
  const previousMode = process.env.NODE_ENV;
  t.after(() => {
    if (previousMode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousMode;
  });
  process.env.NODE_ENV = production ? "production" : "development";
  const define = { "import.meta.env.VITE_BACKEND_URL": JSON.stringify("/mock"), "import.meta.env.VITE_PGI_TEST_YEAR_2099": JSON.stringify("1") };
  // Serve the real production bundle from memory. No test globals in this build.
  const bundle = production && await build({ root, define, logLevel: "error", build: { write: false } });
  const control = { calls: [], prompts: 0, network: [], jsPosts: 0 };
  let saves = 0;
  let refreshes = 0;
  let pendingHeartbeat;
  let holdHeartbeat = false;
  let releases = 0;
  let commission;
  let saveConflict;
  let refuseSaveOnce = false;
  let currentDuration;
  const mock = {
    name: "monthly-preparation-test-api",
    enforce: "pre",
    transform(code, id) {
      const monthPage = id.match(/\/src\/pages\/MonthT([1-4])\.jsx$/);
      if (navigation && monthPage) {
        // Exercise all four existing paginated variants only in the local test harness.
        const point = monthPage[1];
        return `import PagedMonth from "../features/monthT${point}/MonthT${point}Table1";\n` +
          code.replace(`<MonthT${point}Table />`, `{new URLSearchParams(location.search).has("testPaged") ? <PagedMonth /> : <MonthT${point}Table />}`);
      }
      const dayPage = id.match(/\/src\/pages\/DayT([1-3])\.jsx$/);
      if (navigation && dayPage) {
        const point = dayPage[1];
        return `import PagedDay from "../features/dayT${point}/DayT${point}Table1";\n` +
          code.replace(`<DayT${point}Table />`, '{new URLSearchParams(location.search).has("testPaged") ? <PagedDay /> : <DayT' + point + 'Table />}');
      }
      if (navigation && id.endsWith("/src/App.jsx")) {
        // Exercise the shared layout without PGI callbacks in a separate document.
        return code.replace("const content = (confirmedUser)", 'if (location.search === "?shared") return <ProtectedRoute><WorkspaceLayout navigation={navigation} /></ProtectedRoute>; const content = (confirmedUser)').replace("const client = useQueryClient();", "const client = useQueryClient(); window.testClient = client;") +
          '\nimport { preparationAccess as testAccess } from "./services/preparationAccess"; window.testRouter = router; window.testAccess = testAccess;';
      }
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const url = new URL(request.url, "http://localhost");
        if (production && url.pathname.startsWith(base + "/")) {
          const file = [base + "/", base + "/mesecni/priprema"].includes(url.pathname) ? "index.html" : url.pathname.slice(base.length + 1);
          // Vite write:false returns Rollup assets, not the public directory.
          // Mirror Vite's public copy for these two explicitly allowed files.
          if (file === "monthly-preparation-guide/index.html" || file === "monthly-preparation-guide/guide.pdf") {
            const type = file.endsWith(".pdf") ? "application/pdf" : "text/html; charset=utf-8";
            return response.writeHead(200, { "Content-Type": type }).end(readFileSync(join(root, "public", file)));
          }
          const asset = bundle.output.find(item => item.fileName === file);
          if (!asset) return response.writeHead(404).end();
          const type = file.endsWith(".html") ? "text/html; charset=utf-8" :
            file.endsWith(".css") ? "text/css" : "text/javascript";
          return response.writeHead(200, { "Content-Type": type }).end(asset.code ?? asset.source);
        }
        if (!url.pathname.startsWith("/mock/")) return next();
        const path = url.pathname.slice(5);
        const op = request.method + " " + path.split("/").pop();
        const swappedIdentity = control.bindingMismatch === op;
        const period = Object.fromEntries(["year", "month"].map((key) => [key, Number(url.searchParams.get(key))]));
        const tipd = Number(url.searchParams.get("tipd"));
        const json = (data, status = 200) => {
          const reply = () => {
            response.writeHead(status, { "Content-Type": "application/json" });
            response.end(JSON.stringify(data));
          };
          if (control.delayReply === op) {
            delete control.delayReply;
            control.deliverReply = reply;
          } else reply();
        };
        if (navigation) {
          control.calls.push(op);
          if (control.hold === op) {
            control.hold = null;
            control.resume = () => {
              if (op === "POST release" && control.failRelease) return json({ code: "lock_commit_failed" }, 500);
              if (op === "POST release") return response.writeHead(204).end();
              if (op === "POST logout") {
                response.writeHead(200, { "Content-Type": "application/json", "Content-Length": "64" });
                response.write("{");
                return setTimeout(() => response.destroy(), 30);
              }
              if (op === "POST izmene" && control.unknown) return json({ code: "save_commit_failed" }, 500);
              if (op === "POST izmene") return json({ idOperacije: "12345678-1234-1234-1234-123456789abc",
                izmenjenoDogadjaja: 0, izmenjenoStavki: 1, izmenjenoPolja: 1 });
            };
            return request.resume();
          }
          if (op === "POST release" && control.failRelease) return json({ code: "lock_commit_failed" }, 500);
          if (op === "POST izmene" && control.unknown) return json({ code: "save_commit_failed", idOperacije: control.unknownOperationId }, 500);
          if (op === "POST logout") {
            request.resume();
            if (control.shared) return json({}, 401);
            if (control.success) {
              control.cookies = (request.headers.cookie ?? "").split(";").map(v => v.split("=")[0].trim())
                .filter(name => ["access_token", "refresh_token"].includes(name)).sort();
              response.setHeader("Set-Cookie", ["access_token", "refresh_token"].map(name =>
                name + "=; Max-Age=0; Path=/mock; HttpOnly; SameSite=Lax"));
              return json({ message: "Logged out successfully" });
            }
            if (control.firstLoss) {
              control.firstLoss = false;
              control.success = true;
              return response.destroy();
            }
            if (control.socketLoss) return response.destroy();
            // Interrupt the response body after headers have reached Chromium.
            response.writeHead(200, { "Content-Type": "application/json", "Content-Length": "64" });
            response.write("{");
            return setTimeout(() => response.destroy(), 30);
          }
          if (op === "GET logout-status") return json({ status: control.logoutStatus ?? "session_present" });
        }
        if (path.startsWith('/mesecni/priprema') && !path.endsWith('/komisije')) {
          const actualUser = swappedIdentity ? 102 : control.userId ?? 101;
          const actual = `${actualUser}:${control.profileId ?? 200 + commission.id}:${control.commissionId ?? commission.id}`;
          const expected = request.headers['x-pgi-preparation-identity'];
          if (expected !== actual && !(path.endsWith('/release') && expected?.split(':')[0] === String(actualUser))) {
            delete control.bindingMismatch;
            if (swappedIdentity) {
              control.deliverReply = null;
              control.delayReply = "GET get_user_by_token";
            }
            control.rejectedBindings = (control.rejectedBindings ?? 0) + 1;
            request.resume();
            return json({ code: 'preparation_identity_mismatch' }, 409);
          }
        }
        if (path === "/users/get_user_by_token") {
          if (control.authStatus) return json({}, control.authStatus);
          return json({ user_id: control.userId ?? 101, user_role: control.roles ?? ["PGI"] });
        }
        if (path === "/tokens/renew_access") {
          refreshes++;
          return json({ access_token_expires_at: new Date(Date.now() + 60_000).toISOString() }, control.renewStatus ?? 200);
        }
        if (path.endsWith("/komisije")) return json({
          identityBindingVersion: control.legacyBackend ? undefined : 1,
          aktivnaKomisija: { ...commission, id: control.commissionId ?? commission.id },
          aktivniProfil: { idUser: control.profileUserId ?? control.userId ?? 101, idKor: control.profileId ?? 200 + commission.id },
          podrzaneTacke: [1, 2, 3, 4],
        }, control.profileStatus ?? 200);
        if (path.endsWith("/vrste-dogadjaja")) return json({ vrste: [{ id: "47", sifra: "47", naziv: "Test" }] });
        if (historyReport && path.startsWith("/mesecni/istorija")) {
          return historyResponse(control, url, request, json);
        }
        if (path.endsWith("/istorija")) {
          const { searchParams } = url;
          const second = searchParams.has("cursor");
          const item = searchParams.get("obuhvat") === "stavka";
          if (item && searchParams.get("idPiDd") !== "9999999999999999999") return json({ code: "history_not_found" }, 404);
          return json({
            sledeciKursor: !second && !item ? "next-mock-page" : null,
            operacije: Array.from({ length: item || second ? 1 : 20 }, (_, index) => ({
              idOperacije: String((second ? 20 : 0) + index + 1),
              vreme: "2026-12-23T13:54:15.123456Z", korisnik: null, izvor: "WEB",
              komisija: { sifra: null, naziv: null },
              izmene: [
                { idIstorije: "9999999999999999997", labela: item ? "Опис ставке" : "Текст догађаја",
                  prethodno: { stanje: "null", duzina: null }, novo: { stanje: "content", duzina: 15000 } },
                { idIstorije: "9999999999999999998", labela: "Избор комисије",
                  prethodno: { stanje: "empty", duzina: 0 }, novo: { stanje: "content", duzina: 1 } },
                ...(item ? [{ idIstorije: "9999999999999999999", labela: "Врста догађаја", prethodno: { stanje: "content", duzina: 2 }, novo: { stanje: "content", duzina: 2 } }] : []),
              ],
            })),
          });
        }
        if (path.endsWith("/istorija/vrednosti")) {
          const id = url.searchParams.get("idIstorije");
          if (id.endsWith("9")) return json({ idIstorije: id, prethodno: { stanje: "content", vrednost: "12", naziv: "Плански рад" }, novo: { stanje: "content", vrednost: "13" } });
          return json({ idIstorije: id, prethodno: { stanje: "null", vrednost: null },
            novo: { stanje: "content", vrednost: id.endsWith("8") ? " " : "<b>историја</b>\n" + "Љ😀".repeat(5000) } });
        }
        if (path.endsWith("/release")) {
          releases++;
          request.resume();
          return response.writeHead(204).end();
        }
        if (path.endsWith("/lock") && request.method === "GET") return json({ period, locked: false });
        if (path.endsWith("/lock") && request.method === "POST" && control.otherOwner) {
          request.resume();
          return json({ code: "lock_busy" }, 409);
        }
        if (path.endsWith("/lock") || path.endsWith("/heartbeat")) {
          request.setEncoding("utf8");
          let body = "";
          request.on("data", (chunk) => { body += chunk; });
          request.on("end", () => {
            const { year, month } = JSON.parse(body);
            if (path.endsWith("/heartbeat") && control.expireLease) {
              return json({ code: "lock_invalid_or_expired" }, 409);
            }
            const reply = () => json({ period: { year, month }, locked: true, lockToken: "0123456789ABCDEF0123456789ABCDEF",
              expiresInSeconds: 300 }, request.method === "POST" ? 201 : 200);
            if (control.delayAcquire && path.endsWith("/lock")) control.resume = reply;
            else if (path.endsWith("/heartbeat") && control.pauseHeartbeat) control.resumeHeartbeat = reply;
            else if (path.endsWith("/heartbeat") && holdHeartbeat) pendingHeartbeat = reply;
            else reply();
          });
          return;
        }
        if (path.endsWith("/izmene")) {
          saves++;
          if (refuseSaveOnce) {
            refuseSaveOnce = false;
            return json({ code: "unauthenticated" }, 401);
          }
          if (saveConflict) {
            const conflict = saveConflict;
            saveConflict = null;
            currentDuration = "01:02";
            return json({ code: "original_value_conflict", konflikti: [conflict] }, 409);
          }
          return json({ idOperacije: "12345678-1234-1234-1234-123456789abc",
            izmenjenoDogadjaja: 0, izmenjenoStavki: 1, izmenjenoPolja: 1 });
        }
        if (control.layoutReportData && path === "/mrc") {
          return json([{ id: 1, name_cir: "РДЦ – демонстрација" }, { id: 7, name_cir: "РДЦ 7 – демонстрација" }, { id: 9, name_cir: "Сви" }]);
        }
        if (control.layoutReportData && ["/dnevni", "/dnevnip", "/dnevnit4p", "/pogonski", "/pogonskip", "/pogonskit4"].includes(path)) {
          if (control.layoutDetailData) {
            if (path === "/dnevnip") (control.dailyPageRequests ??= []).push({ tipd, page: url.searchParams.get("page_id") });
            const rows = Array.from({ length: 6 }, (_, index) => ({
              id: index + 1, id1: String(100 + index), id2: "2",
              vrepoc: "05.07.2026 08:12", vrezav: "05.07.2026 12:36",
              vrepoc_hhmi: "08:12", vrezav_hhmi: "12:36", poc_pp: "A", zav_pp: "B",
              trajnje: "04:24", ob_sif: "DEMO-110", naz_ob: "Демонстрациони објекат са дужим називом",
              polje_trafo: "ДВ страна 110 kV", snaga: "12", naziv_vrpd: "Ispad",
              gr_uzrok: "Технички узрок", uzrok: "Контрола", weather_conditions: "Падавине",
              gr_razlog: "Планирано", razlog: "Испитивање",
              description: ("Демонстрациони вишередни опис догађаја.\n").repeat(10) + "КРАЈ ОПИСА",
              tekst: ("Демонстрациони вишередни текст догађаја.\n").repeat(10) + "КРАЈ ОПИСА",
              mrc: "Демонстрациони центар"
            }));
            const page = Number(url.searchParams.get("page_id") || 1);
            const size = Number(url.searchParams.get("page_size") || rows.length);
            return json({ total: rows.length, dogadjaji: rows.slice((page - 1) * size, page * size) });
          }
          return json({ total: 2, dogadjaji: [{ vrpd: "1" }, { vrpd: "47" }] });
        }
        if (["/mesecni", "/mesecnip", "/mesecnit4", "/mesecnit4p"].includes(path)) {
          (control.reportRequests ??= []).push({ path, komisija: url.searchParams.get("komisija"), tipd, start: url.searchParams.get("start_date"), fup: url.searchParams.get("fup"), page: url.searchParams.get("page_id") });
          if (control.layoutReportData) {
            const t4 = path.startsWith("/mesecnit4");
            const rows = Array.from({ length: 6 }, (_, index) => ({
              id: index + 1, id_pi_dd: String(9001 + index), tipd: String(tipd),
              id1: String(10001 + (t4 ? index : Math.floor(index / 2))), id2: "100", datizv: "05.07.2099",
              datizv_full: "2099-07-05T08:12:01", vrepoc: "05.07.2099 08:12",
              vrezav: "05.07.2099 12:36", trajnje: "04:24", traj_raw: "04:24",
              effective_traj: "04:24", vrpd: "1", effective_vrpd: index % 2 ? "47" : "1",
              effective_naziv_vrpd: index % 2 ? "Ispad" : "Демонстрациона врста догађаја",
              ob_sif: "DEMO-110", naz_ob: "Демонстрациони објекат са дужим називом",
              polje_trafo: "ДВ страна 110 kV — демонстрационо поље",
              weather_conditions: "Падавине", uzrok: "Технички узрок / Контрола",
              razlog: "Планирано укључење / Испитивање опреме",
              description: control.layoutDetailData ? ("Демонстрациони вишередни опис догађаја.\n").repeat(18) + "КРАЈ ОПИСА" : "Демонстрациони текст догађаја за проверу распореда.",
              mrc: "Демонстрациони диспечерски центар",
              tekst: control.layoutDetailData ? ("Демонстрациони вишередни групни текст.\n").repeat(10) + "КРАЈ ОПИСА" : "Демонстрациони групни текст за проверу приказа Т4.",
              ...(t4 ? { tipd: "4" } : {}),
            }));
            const page = Number(url.searchParams.get("page_id") || 1);
            const size = Number(url.searchParams.get("page_size") || rows.length);
            return json({ total: rows.length, dogadjaji: rows.slice((page - 1) * size, page * size) });
          }
          if (control.unionReportData && path === "/mesecni") {
            const code = url.searchParams.get("komisija");
            const entries = [
              { id: 1, flags: ["1", "1", "1"], type: "Original A", vrpd: "12", duration: "01:20" },
              { id: 2, flags: ["0", "1", "1"], type: "Original B", vrpd: "13", duration: "02:10" },
              { id: 3, flags: ["0", null, " "], type: "Not selected", vrpd: "14", duration: "03:00" },
            ];
            const rows = entries.filter(entry => code === "0" ? entry.flags.includes("1") : entry.flags[Number(code)-1] === "1")
              .map(entry => ({
                id: entry.id, id_pi_dd: String(2000 + entry.id), tipd: String(tipd),
                id1: String(entry.id), id2: "1", datizv_full: "2099-07-05T08:12:01", datizv: "05.07.2099",
                trajnje: entry.duration, traj_raw: entry.duration, traj_dv: "00:00", traj_vno: "24:00",
                vrpd: entry.vrpd, naziv_vrpd: entry.type, id_s_vrpd_zam: "21", nazvrpd_zam: "Corrected",
                effective_vrpd: code === "0" ? entry.vrpd : "21",
                effective_naziv_vrpd: code === "0" ? entry.type : "Corrected",
                effective_traj: entry.duration, traj_correction: null, description: "Synthetic event",
              }));
            return json({ total: rows.length, dogadjaji: rows });
          }
          if (control.groupedReportData && path === "/mesecnip") {
            const rows = Array.from({ length: 7 }, (_, index) => ({
              id: index + 1, id_pi_dd: String(1001 + index), tipd: "1", id1: index < 6 ? "91" : "92",
              id2: String(index + 1), datizv_full: "2099-07-05T08:12:01", datizv: "05.07.2099",
              trajnje: "01:00", effective_vrpd: "1", effective_naziv_vrpd: "Nova vrsta",
              description: index < 6 ? "Duga grupa" : "Zasebna grupa",
            }));
            const page = Number(url.searchParams.get("page_id"));
            const size = Number(url.searchParams.get("page_size"));
            return json({ total: rows.length, dogadjaji: rows.slice((page - 1) * size, page * size) });
          }
          if (control.groupedReportData && path === "/mesecni") {
            const row = (id, stamp, id1) => ({
              id, id_pi_dd: String(1000 + id), tipd: String(tipd), id1, id2: String(id),
              datizv: "05.07.2099", datizv_full: stamp, vrepoc: "08:00", vrezav: "09:00",
              trajnje: "01:00", traj_raw: "01:00", effective_vrpd: "1",
              effective_naziv_vrpd: "Nova vrsta", description: "Zajednički tekst",
            });
            const rows = [
              row(1, "2099-07-05T08:12:01", "91"),
              row(2, "2099-07-05T08:12:01", "91"),
              row(3, "2099-07-05T09:12:01", "91"),
              row(4, "2099-07-05T09:12:01", "92"),
            ];
            return json({ total: rows.length, dogadjaji: rows });
          }
          if (control.commissionReportData && path === "/mesecni") {
            const code = url.searchParams.get("komisija");
            const filter = url.searchParams.get("fup");
            const rows = tipd === 3 || filter === "TR" ? [] : [{
              id: 1, id_pi_dd: "9999999999999999999", tipd: String(tipd),
              datizv: "05.07.2099", datizv_full: "2099-07-05T08:12:01",
              vrepoc: "08:00", vrezav: "09:00", trajnje: "01:00", traj_raw: "01:00",
              traj_correction: code === "4" ? "00:00" : code === "3" ? "02:30" : null,
              effective_traj: code === "4" ? "00:00" : code === "3" ? "02:30" : "01:00",
              vrpd: "12", naziv_vrpd: "Original", effective_vrpd: "999",
              effective_naziv_vrpd: tipd === 2 ? "Uključeno" : "Nova vrsta",
            }];
            const empty = rows.length === 0;
            const subtotal = empty ? null : code === "4" ? 0 : code === "3" ? 150 : 60;
            return json({ total: rows.length, dogadjaji: rows,
              duration_total: { unit: tipd === 3 ? "HOURS" : "MINUTES", physical_rows: rows.length,
                valid_rows: empty ? 0 : 1, null_rows: 0, invalid_rows: 0,
                known_subtotal: subtotal, complete_total: subtotal,
                total_state: empty ? "EMPTY" : "COMPLETE" }
            });
          }
          return json({ total: 1, dogadjaji: [] });
        }
        if (path === "/reports/pi-mm/pdf") {
          const expected = request.headers["x-pgi-report-identity"];
          const actual = String(control.userId ?? 101);
          (control.reportPDFRequests ??= []).push({ komisija: url.searchParams.get("komisija"), expected });
          if (!(control.roles ?? ["PGI"]).includes("PGI")) return json({}, 403);
          if (expected !== actual) return json({ code: "report_identity_mismatch" }, 409);
          return response.writeHead(200, {
            "Content-Type": "application/pdf", "Cache-Control": "no-store", "X-PGI-Report-Identity": actual,
          }).end("%PDF-1.4");
        }
        if (path === "/mesecni/priprema") return json({
          period, tipd, aktivnaKomisija: commission, totalGroups: 1, totalRows: 1,
          dogadjaji: [{
            kljuc: { datizv: `${period.year}-${String(period.month).padStart(2, "0")}-01T00:00:00`, id_s_tipd: tipd, id1: "91" },
            rbr: 1, izboriKomisija: Array(8).fill(null), tekst: "Test",
            stavke: [{ id_pi_dd: "9999999999999999999", stav: 1, opis: swappedIdentity ? "synthetic-B-private" : "Test",
              original: { trajanje: "01:00" },
              korekcijePoKomisiji: { [commission.sifra]: { trajanje: control.databaseDuration ?? currentDuration, id_s_vrpd: null, napomena: null } } }],
          }],
        });
        return json({}, 404);
      });
    },
  };
  const server = await createServer({ root, plugins: [mock], server: { host: "127.0.0.1", port: 0, watch: null },
    define });
  let browser, client;
  t.after(async () => {
    await client?.close();
    await browser?.close();
    await server.close();
  });
  await server.listen();
  browser = await launchBrowser(executable, ["--headless=new", "--disable-gpu"]);
  client = await connectBrowser(browser.address, async (event, command) => {
    if (navigation && event.method === "Network.requestWillBeSent") {
      const { method, url } = event.params.request;
      if (new URL(url).pathname.startsWith("/mock/")) control.network.push(method + " " + new URL(url).pathname.split("/").pop());
    }
    if (navigation && event.method === "Runtime.bindingCalled" && event.params.name === "reportPost") control.jsPosts++;
    if (navigation && event.method === "Fetch.requestPaused") {
      await command("Fetch.fulfillRequest", { requestId: event.params.requestId, responseCode: 200,
        body: Buffer.from("Portal test").toString("base64") }, event.sessionId);
    }
    if (navigation && event.method === "Page.javascriptDialogOpening") {
      control.prompts++;
      await command("Page.handleJavaScriptDialog", { accept: false }, event.sessionId);
    }
  }, () => {});
  const { targetId } = await client.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await client.send("Target.attachToTarget", { targetId, flatten: true });
  const send = async (method, params = {}) => {
    try {
      return await client.send(method, params, sessionId);
    } catch (error) {
      throw new Error(`${method}: ${error.message}`, { cause: error });
    }
  };
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true });
    assert.equal(exceptionDetails, undefined, "page JavaScript evaluation");
    return result.value;
  };
  async function wait(expression, description) {
    for (let retry = 0; retry < 100; retry++) {
      if (await evaluate(expression)) return;
      await delay(100);
    }
    const info = await evaluate("location.pathname + ' ' + history.state?.idx + ' ' + document.body.innerText.slice(265,600)");
    console.error(description, info);
    assert.fail(description + " " + info);
  }
  async function click(selector, { hitTest = false } = {}) {
    const point = await evaluate(`(() => {
      const element = document.querySelector(${JSON.stringify(selector)});
      if (!element) return null;
      const r = element.getBoundingClientRect();
      const center = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      if (!${hitTest}) return center;
      const hit = ({ x, y }) => element.contains(document.elementFromPoint(x, y));
      if (hit(center)) return center;
      const fractions = [0.25, 0.75, 0.1, 0.9];
      const candidates = [0.5, 0.25, 0.75].flatMap(y => fractions.map(x => ({
        x: r.x + x * r.width, y: r.y + y * r.height
      })));
      const visible = candidates.find(hit);
      return visible ? { ...visible, alternate: true } : null;
    })()`);
    assert.ok(point, "No visible pointer target for " + selector);
    if (point.alternate) t.diagnostic("Pagination center occluded; clicking exposed button area");
    const { x, y } = point;
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
  }
  const port = server.httpServer.address().port;
  if (navigation) {
    commission = { id: 3, sifra: "3", naziv: "VN" };
    currentDuration = null;
    if (historyReport) return historyScenario({ send, evaluate, wait, control, production, url: "http://127.0.0.1:" + port + base });
    if (production) {
      await send("Page.navigate", { url: "http://127.0.0.1:" + port + base + "/mesecni/priprema" });
      await wait("Boolean(document.querySelector('[data-action=start]:enabled'))", "production review");
      const guideResponse = await fetch(`http://127.0.0.1:${port}${base}/monthly-preparation-guide/index.html`);
      assert.equal(guideResponse.status, 200);
      assert.match(await guideResponse.text(), /Преузми PDF/);
      const pdfResponse = await fetch(`http://127.0.0.1:${port}${base}/monthly-preparation-guide/guide.pdf`);
      assert.equal(pdfResponse.status, 200);
      assert.equal(Buffer.from(await pdfResponse.arrayBuffer()).subarray(0, 5).toString(), "%PDF-");
      await click('[aria-label="Одјави се"]');
      await wait("document.body.textContent.includes('Провери исход одјаве')", "unconfirmed production logout");
      assert.equal(await evaluate("document.querySelectorAll('dialog, [data-monthly-preparation], .tsqd-parent-container').length"), 0);
      assert.equal(await evaluate("typeof window.testClient"), "undefined");
      assert.deepEqual(control.calls.slice(-2), ["POST logout", "GET logout-status"]);
      return;
    }
    control.switchTab = async (waitHidden) => {
      const other = await client.send("Target.createTarget", { url: "about:blank" });
      try {
        await client.send("Target.activateTarget", other);
        await waitHidden();
        await client.send("Target.activateTarget", { targetId });
      } finally {
        await client.send("Target.closeTarget", other);
      }
    };
    return navigationScenarios({ t, send, evaluate, wait, click, control, port, base,
      conflict(value) { saveConflict = value; },
    });
  }
  const save = '[data-action="save"]';
  for (const [width, dark, point, code] of [
    [1280, false, 1, 3], [800, true, 1, 4],
    [800, true, 2, 3], [1280, false, 2, 4],
    [1280, false, 3, 3], [800, true, 3, 4],
  ]) {
    commission = { id: code, sifra: String(code), naziv: code === 3 ? "VN" : "DV" };
    currentDuration = null;
    const input = point === 3 ? 'input[placeholder="DD:HH"]' : 'input[placeholder="HH:MM"]';
    await send("Emulation.setDeviceMetricsOverride", { width, height: 850, deviceScaleFactor: 1, mobile: false });
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: dark ? "dark" : "light" }] });
    await send("Page.navigate", { url: `http://127.0.0.1:${port}${base}/mesecni/priprema` });
    await wait('document.querySelector(\'[data-action="start"]:enabled\') !== null', "synthetic page did not reach review");
    assert.equal(await evaluate('document.documentElement.classList.contains("dark-mode")'), dark);
    if (point > 1) {
      const pointSelect = 'label:has(option[value="4"]):not(:has(option[value="5"])) select';
      await click(pointSelect);
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: "End", windowsVirtualKeyCode: 35 });
      for (let i = point; i < 4; i++) {
        await send("Input.dispatchKeyEvent", { type: "keyDown", key: "ArrowUp", windowsVirtualKeyCode: 38 });
      }
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", windowsVirtualKeyCode: 13 });
      await wait(`document.querySelector("table")?.getAttribute("aria-label")?.endsWith("Т${point}")`, "report point did not change");
    }
    await click('[data-action="start"]');
    await wait(`document.querySelector(${JSON.stringify(input)}) !== null`, "synthetic page did not reach editing");
    await wait('Boolean(document.querySelector(\'table select[aria-label="Корекција: Врста догађаја"]:enabled\'))', "event type list did not stabilize");
    const geometry = () => evaluate(`[...document.querySelectorAll(
      ${JSON.stringify(`${input}, ${save}, table, thead, tbody tr, textarea`)}
    )].map(el => el.getBoundingClientRect().toJSON())`);
    const guide = await evaluate(`(() => {
      const link = document.querySelector('a[href$="monthly-preparation-guide/index.html"]');
      return { href: link.getAttribute("href"), target: link.target, rel: link.rel,
        height: link.getBoundingClientRect().height };
    })()`);
    assert.equal(guide.href, base + "/monthly-preparation-guide/index.html");
    assert.equal(guide.target, "_blank");
    assert.match(guide.rel, /noopener/);
    assert.equal(guide.height, 33);
    assert.equal(await evaluate(`[...document.querySelectorAll('[data-preparation-toolbar] button[data-action]:not([hidden])')]
      .every(button => button.getBoundingClientRect().height === 33)`), true);
    const initial = await geometry();
    await click(input);
    await send("Input.insertText", { text: point === 3 ? "00:24" : "10:60" });
    await wait('Boolean(document.querySelector(\'input[aria-invalid="true"][aria-describedby]\'))', "invalid duration not detected");
    assert.deepEqual(await geometry(), initial);
    assert.equal(await evaluate(`(() => {
      const field = document.querySelector(${JSON.stringify(input)});
      const alert = document.getElementById(field.getAttribute("aria-describedby"));
      return alert?.parentElement === document.body && !alert.hasAttribute("data-offscreen") &&
        document.querySelector(${JSON.stringify(save)}).disabled;
    })()`), true);
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "a", code: "KeyA", modifiers: 2, windowsVirtualKeyCode: 65 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "a", code: "KeyA", modifiers: 2, windowsVirtualKeyCode: 65 });
    await send("Input.insertText", { text: point === 3 ? "01:12" : "01:30" });
    await wait(`!document.querySelector(${JSON.stringify(save)}).disabled`, "valid edit did not enable save");
    assert.deepEqual(await geometry(), initial);
    if (point === 1) {
      const expectedSaves = saves;
      const pagesBeforeGuide = await client.send("Target.getTargets");
      await click('a[href$="monthly-preparation-guide/index.html"]');
      let guideTab;
      for (let retry = 0; retry < 100 && !guideTab; retry++) {
        const { targetInfos } = await client.send("Target.getTargets");
        guideTab = targetInfos.find(info => info.url.endsWith("/monthly-preparation-guide/index.html") &&
          !pagesBeforeGuide.targetInfos.some(previous => previous.targetId === info.targetId));
        if (!guideTab) await delay(100);
      }
      assert.ok(guideTab, "guide did not open in a separate tab");
      await client.send("Target.closeTarget", { targetId: guideTab.targetId });
      await client.send("Target.activateTarget", { targetId });
      await wait(`!document.querySelector(${JSON.stringify(save)}).disabled`, "draft unavailable after guide");
      assert.equal(await evaluate(`document.querySelector(${JSON.stringify(input)}).value`), "01:30");
      assert.equal(saves, expectedSaves);
      const snapshot = () => evaluate(`({
        boxes: [...document.querySelectorAll('[data-preparation-toolbar], table, [aria-label="Детаљи означеног догађаја"], [role="separator"]')]
          .map(el => ({ rect: el.getBoundingClientRect().toJSON(), x: el.scrollLeft, y: el.scrollTop })),
        editor: Boolean(document.querySelector(${JSON.stringify(input)})),
        active: document.activeElement?.tagName
      })`);
      const ready = await snapshot();
      holdHeartbeat = true;
      try {
        await evaluate('window.dispatchEvent(new Event("focus"))');
        await wait(`document.querySelector(${JSON.stringify(save)}).disabled`, "SAVE remained enabled while revalidating");
        for (let retry = 0; retry < 100 && !pendingHeartbeat; retry++) await delay(10);
        assert.ok(pendingHeartbeat, "focus did not start a heartbeat");
        const blocked = await snapshot();
        assert.equal(blocked.editor, ready.editor, "lease revalidation replaced the mounted editor");
        assert.deepEqual(blocked.boxes, ready.boxes, "lease revalidation changed layout or scroll position");
        assert.equal(await evaluate(`document.querySelector(${JSON.stringify(input)}).disabled`), true);
        if (width === 1280) {
          assert.equal(await evaluate(`(() => {
            const boxes = [...document.querySelectorAll('[data-preparation-toolbar] button:not([hidden])')]
              .map(button => button.getBoundingClientRect());
            return Math.max(...boxes.map(box => box.top)) < Math.min(...boxes.map(box => box.bottom));
          })()`), true);
        }
        await click('textarea[aria-label="Напомена"]');
        await click(save);
      } finally {
        holdHeartbeat = false;
        pendingHeartbeat?.();
        pendingHeartbeat = null;
      }
      await wait(`!document.querySelector(${JSON.stringify(save)}).disabled`, "SAVE did not recover after heartbeat");
      assert.equal(saves, expectedSaves);
    }
    const before = saves;
    await click(save);
    await wait('document.querySelector(\'[data-action="discard"]\').hidden', "save did not clear local edits");
    assert.equal(saves, before + 1);
    if (point === 1) {
      await wait(`Boolean(document.querySelector(${JSON.stringify(input)}))`, "editor unavailable after refresh");
      // The second edit starts with the previous confirmation on screen.
      const previousButton = await evaluate(`document.querySelector(${JSON.stringify(save)}).getBoundingClientRect().toJSON()`);
      await click(input);
      await send("Input.insertText", { text: "02:00" });
      await wait(`!document.querySelector(${JSON.stringify(save)}).disabled`, "second edit did not enable save");
      assert.deepEqual(await evaluate(`document.querySelector(${JSON.stringify(save)}).getBoundingClientRect().toJSON()`), previousButton);
      const now = new Date();
      const prior = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      saveConflict = { kljuc: { datizv: `${prior.getFullYear()}-${String(prior.getMonth() + 1).padStart(2, "0")}-01T00:00:00`,
        id_s_tipd: 1, id1: "91" }, id_pi_dd: "9999999999999999999", polje: "trajanje" };
      await click(save);
      const keep = 'dialog[open] button:nth-last-child(2)';
      await wait(`document.querySelector(${JSON.stringify(keep)})?.disabled === false`, "conflict actions not available");
      assert.equal(saves, before + 2);
      assert.equal(await evaluate(`(() => {
        const dialog = document.querySelector('dialog[open]');
        const footer = dialog.lastElementChild;
        const bounds = dialog.getBoundingClientRect();
        return footer.getBoundingClientRect().bottom <= bounds.bottom &&
          [...footer.querySelectorAll("button")].every(button => button.getBoundingClientRect().height >= 40);
      })()`), true);
      await click(keep);
      await wait(`!document.querySelector(${JSON.stringify(save)}).disabled`, "resolved draft was not ready");
      assert.equal(saves, before + 2);
      await click(save);
      await wait('document.querySelector(\'[data-action="discard"]\').hidden', "resolved save did not clear local edits");
      assert.equal(saves, before + 3);
      await wait(`Boolean(document.querySelector(${JSON.stringify(input)}))`, "editor unavailable after resolved save");
      await click(input);
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: "a", code: "KeyA", modifiers: 2, windowsVirtualKeyCode: 65 });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: "a", code: "KeyA", modifiers: 2, windowsVirtualKeyCode: 65 });
      await send("Input.insertText", { text: "03:00" });
      await wait(`!document.querySelector(${JSON.stringify(save)}).disabled`, "auth scenario draft unavailable");
      const beforeRenew = refreshes;
      refuseSaveOnce = true;
      await click(save);
      for (let retry = 0; refreshes === beforeRenew && retry < 100; retry++) await delay(100);
      assert.ok(refreshes > beforeRenew, "authentication was not renewed");
      await wait(`!document.querySelector(${JSON.stringify(save)}).disabled`, "SAVE unavailable after lease reconfirmation");
      assert.equal(saves, before + 4, "authentication renewal must not replay SAVE");
      await click(save);
      await wait('document.querySelector(\'[data-action="discard"]\').hidden', "explicit SAVE after renewal did not clear draft");
      assert.equal(saves, before + 5);
    }
    await wait(`(() => {
      const button = document.querySelector('[data-action="finish"]:enabled');
      if (!button) return false;
      const box = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    })()`, "finish remained unavailable or covered by the SAVE confirmation");
    const beforeRelease = releases;
    await click('[data-action="finish"]');
    for (let retry = 0; releases === beforeRelease && retry < 100; retry++) await delay(50);
    assert.equal(releases, beforeRelease + 1, await evaluate("document.querySelector('[data-preparation-toolbar]').innerText"));
    await wait(`!document.querySelector(${JSON.stringify(input)}) &&
      !document.querySelector('[data-action="recheck"]').hidden`, `release did not return to review for ${width}/T${point}/${code}`);
    assert.equal(await evaluate(`Boolean(document.querySelector(${JSON.stringify(input)}))`), false);
    assert.equal(await evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth"), true);
    await evaluate('localStorage.removeItem("isDarkMode")');
  }
  assert.ok(refreshes > 0);
}
