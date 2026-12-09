import { createInterface } from "node:readline";
import { connectBrowser, launchBrowser } from "./browser.mjs";
import { createInterceptor, patterns } from "./interceptor.mjs";

const executable = process.argv[2];
if (!executable || process.argv.length !== 3) {
  console.error("Usage: node tools/preparation-interceptor/run.mjs <chrome.exe or msedge.exe>");
  process.exit(1);
}

let browser;
let connection;
let consoleInput;
let interceptor;
let stopping = false;
async function stop(failed = false) {
  if (stopping) return;
  stopping = true;
  interceptor?.off();
  consoleInput?.close();
  if (failed) {
    console.error("Interception stopped after a browser/protocol error. Verify database state before retrying.");
    process.exitCode = 1;
  }
  await connection?.close();
  try {
    await browser?.close();
  } catch {
    console.error("Temporary test profile cleanup failed.");
    process.exitCode = 1;
  }
}

try {
  browser = await launchBrowser(executable);
  interceptor = createInterceptor((...args) => connection.send(...args), (result) => console.log(JSON.stringify(result)));
  connection = await connectBrowser(browser.address, async ({ method, params, sessionId }, send) => {
    if (method === "Target.attachedToTarget") {
      await send("Fetch.enable", { patterns }, params.sessionId);
      await send("Runtime.runIfWaitingForDebugger", {}, params.sessionId);
    } else if (method === "Target.detachedFromTarget") {
      interceptor.detached(params.sessionId);
    } else if (method === "Fetch.requestPaused") {
      await interceptor.paused(params, sessionId);
    }
  }, () => void stop(true));
  await connection.send("Target.setAutoAttach", {
    autoAttach: true, waitForDebuggerOnStart: true, flatten: true, filter: [{ type: "page" }],
  });
  toConsole();
} catch {
  await stop(true);
}

function toConsole() {
  console.log("Open http://localhost:5100/ in the test browser and sign in. Interception: off.");
  console.log("A/B: SAVE before/after backend; C/D: RELEASE before/after backend; OFF; EXIT.");
  consoleInput = createInterface({ input: process.stdin, terminal: false });
  consoleInput.on("line", (line) => {
    const command = line.trim().toUpperCase();
    if (command === "EXIT") void stop();
    else if (command === "OFF") {
      interceptor.off();
      console.log("Interception: off. An already forwarded request may complete.");
    } else if (interceptor.arm(command)) console.log(`Scenario ${command}: armed for one request.`);
    else console.log("Unknown command or another scenario is armed or in flight.");
  });
  consoleInput.on("close", () => void stop());
  process.once("SIGINT", () => void stop());
}
