import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

export async function launchBrowser(executable, extraArgs = []) {
  const parent = resolve(tmpdir());
  const profile = await mkdtemp(join(parent, "pgi-preparation-"));
  const process = spawn(executable, [
    `--user-data-dir=${profile}`, "--remote-debugging-address=127.0.0.1",
    "--remote-debugging-port=0", "--no-first-run", "--no-default-browser-check",
    ...extraArgs, "about:blank",
  ], { stdio: "ignore" });
  const exited = Promise.race([once(process, "exit"), once(process, "error")]).catch(() => {});
  let closed = false;

  async function close() {
    if (closed) return;
    closed = true;
    if (process.exitCode === null && process.signalCode === null) process.kill();
    await exited;
    if (dirname(resolve(profile)) === parent) {
      await rm(profile, { recursive: true, maxRetries: 6, retryDelay: 200 });
    }
  }

  try {
    for (let index = 0; index < 100; index++) {
      if (process.exitCode !== null || process.signalCode !== null || !process.pid) break;
      const contents = await readFile(join(profile, "DevToolsActivePort"), "utf8").catch(() => "");
      const [port, path] = contents.trim().split(/\r?\n/);
      if (/^\d+$/.test(port) && /^\/devtools\/browser\/[\w-]+$/.test(path ?? "")) {
        return { address: `ws://127.0.0.1:${port}${path}`, close };
      }
      await delay(100);
    }
    throw new Error("Browser startup failed");
  } catch (error) {
    await close();
    throw error;
  }
}

export async function connectBrowser(address, onEvent, onFailure) {
  const socket = new WebSocket(address);
  const pending = new Map();
  let sequence = 0;
  let closing = false;

  function send(method, params = {}, sessionId) {
    if (socket.readyState !== WebSocket.OPEN) return Promise.reject(new Error("Browser disconnected"));
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error("Browser command timed out"));
      }, 10_000);
      pending.set(id, { resolve, reject, timer });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (message.id !== undefined) {
      const call = pending.get(message.id);
      if (!call) return;
      pending.delete(message.id);
      clearTimeout(call.timer);
      if (message.error) call.reject(new Error("Browser command failed"));
      else call.resolve(message.result);
      return;
    }
    Promise.resolve().then(() => onEvent(message, send)).catch(() => {
      if (!closing) onFailure();
    });
  });
  socket.addEventListener("close", () => {
    for (const call of pending.values()) {
      clearTimeout(call.timer);
      call.reject(new Error("Browser disconnected"));
    }
    pending.clear();
    if (!closing) onFailure();
  });
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", () => reject(new Error("Browser connection failed")), { once: true });
  });
  return {
    send,
    async close() {
      closing = true;
      await send("Browser.close").catch(() => {});
      socket.close();
    },
  };
}
