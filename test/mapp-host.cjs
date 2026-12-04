const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const saveKey = "fishing-laole-save-v1";
let checks = 0;
function check(value, message) { assert(value, message); checks++; console.log("PASS " + message); }

function host({ permissions = ["storage.read", "storage.write"], get = async () => null, set = async () => null, theme = null } = {}) {
  const calls = [], notice = { textContent: "", classList: { remove() {} } };
  const sdk = {
    ready: Promise.resolve(), permissions: { has: name => permissions.includes(name) },
    localStorage: { getItem: get, setItem: async (key, value) => { calls.push([key, value]); return set(key, value); } },
    theme, lifecycle: { ready: async () => calls.push("ready") },
  };
  const context = vm.createContext({
    miniApp: sdk, console, Blob, URL, atob, Event,
    document: { getElementById: id => id === "hostStorageStatus" ? notice : null, documentElement: { dataset: {} }, addEventListener() {} },
  });
  Object.defineProperty(context, "localStorage", { get() { throw new Error("Native storage must not be touched"); } });
  for (const file of ["host.js", "storage.js"]) vm.runInContext(fs.readFileSync(path.join(root, "js", file), "utf8"), context, { filename: file });
  return { context, calls, notice, api: vm.runInContext("GameHost", context) };
}

(async () => {
  let release;
  const delayed = host({ get: key => key === saveKey ? new Promise(resolve => { release = resolve; }) : Promise.resolve(null) });
  let settled = false;
  delayed.api.ready.then(() => { settled = true; });
  await new Promise(resolve => setImmediate(resolve));
  check(!settled, "startup waits for the old asynchronous save before initializing progress");
  release(JSON.stringify({ coins: 4200, rodLv: 2 }));
  await delayed.api.ready;
  check(vm.runInContext("loadSave().coins === 4200 && loadSave().rodLv === 2", delayed.context), "existing progress reaches the game's normal save loader");

  let unlockWrite;
  const ordered = host({ set: (_, value) => value === "first" ? new Promise(resolve => { unlockWrite = resolve; }) : Promise.resolve(null) });
  await ordered.api.ready;
  const first = ordered.api.storage.setItem(saveKey, "first");
  const second = ordered.api.storage.setItem(saveKey, "second");
  await new Promise(resolve => setImmediate(resolve));
  check(ordered.calls.length === 1, "a later snapshot waits for the in-flight write");
  unlockWrite(); await Promise.all([first, second]);
  check(ordered.calls[1][1] === "second" && ordered.api.storage.getItem(saveKey) === "second", "newest save remains newest after delayed writes");

  for (const permissions of [[], ["storage.write"], ["storage.read"]]) {
    const denied = host({ permissions });
    await denied.api.ready;
    await denied.api.storage.setItem(saveKey, "new progress");
    check(denied.calls.length === 0 && denied.notice.textContent, "missing storage grant permits play without unsafe writes: " + permissions.join(","));
  }
  const unreadable = host({ get: async () => { throw new Error("read failed"); } });
  await unreadable.api.ready;
  await unreadable.api.storage.setItem(saveKey, "default progress");
  check(unreadable.calls.length === 0, "failed reads never overwrite the previous save");

  for (const corrupt of ["{broken", "null", "[]"]) {
    const invalid = host({ get: async () => corrupt });
    await invalid.api.ready;
    await vm.runInContext("saveNow(loadSave())", invalid.context);
    check(invalid.calls.length === 0, "malformed save is preserved: " + corrupt);
  }
  let attempt = 0;
  const retry = host({ set: async () => { if (++attempt === 1) throw new Error("quota"); } });
  await retry.api.ready;
  check(await retry.api.storage.setItem(saveKey, "one") === false, "write failure is reported without an unhandled rejection");
  check(await retry.api.storage.setItem(saveKey, "two") === true, "the queue accepts newer saves after a failed write");
  await retry.api.rendered(); await retry.api.rendered();
  check(retry.calls.filter(value => value === "ready").length === 1, "first-render readiness is sent once");
  console.log(`HOST ADAPTER: ${checks} checks passed`);
})().catch(error => { console.error(error); process.exitCode = 1; });
