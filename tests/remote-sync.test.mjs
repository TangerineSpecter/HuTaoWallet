import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import Fastify from "fastify";
import { openMigratedDatabase } from "../server/dist/db/database.js";
import { registerWalletRoutes } from "../server/dist/wallet.js";
import {
  formatSnapshotName,
  normalizeSftpInput,
  uploadRemoteBackup,
} from "../server/dist/walletRemote.js";

function escapeXml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function installMockWebDavFetch({ origin = "https://dav.example.test", username, password, beforePut }) {
  const files = new Map();
  const expectedAuth = "Basic " + Buffer.from(`${username}:${password}`).toString("base64");
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (input, init = {}) => {
    const url = input instanceof URL ? input : new URL(String(input));
    if (url.origin !== origin) {
      return originalFetch(input, init);
    }

    const headers = new Headers(init.headers);
    if (headers.get("authorization") !== expectedAuth) {
      return new Response("Unauthorized", { status: 401 });
    }

    const method = (init.method ?? "GET").toUpperCase();
    const pathname = url.pathname;

    if (method === "PROPFIND") {
      if (!pathname.startsWith("/dav/hutao")) {
        return new Response("Not Found", { status: 404 });
      }
      const responses = [
        `<d:response><d:href>/dav/hutao/</d:href><d:propstat><d:prop></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>`,
      ];
      for (const [name, entry] of files.entries()) {
        responses.push(
          `<d:response><d:href>/dav/hutao/${encodeURIComponent(name)}</d:href>` +
          `<d:propstat><d:prop><d:getcontentlength>${Buffer.byteLength(entry.content)}</d:getcontentlength>` +
          `<d:getlastmodified>${escapeXml(entry.updatedAt.toUTCString())}</d:getlastmodified></d:prop>` +
          `<d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>`,
        );
      }
      const xml = `<?xml version="1.0" encoding="utf-8"?><d:multistatus xmlns:d="DAV:">${responses.join("")}</d:multistatus>`;
      return new Response(xml, {
        status: 207,
        headers: { "Content-Type": "application/xml; charset=utf-8" },
      });
    }

    const match = /^\/dav\/hutao\/([^/]+)$/.exec(pathname);
    if (!match) {
      return new Response("Not Found", { status: 404 });
    }
    const name = decodeURIComponent(match[1]);

    if (method === "PUT") {
      const content = typeof init.body === "string" ? init.body : "";
      await beforePut?.();
      files.set(name, { content, updatedAt: new Date() });
      return new Response(null, { status: 201 });
    }

    if (method === "GET") {
      const entry = files.get(name);
      if (!entry) return new Response("Not Found", { status: 404 });
      return new Response(entry.content, {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (method === "DELETE") {
      if (!files.has(name)) return new Response("Not Found", { status: 404 });
      files.delete(name);
      return new Response(null, { status: 204 });
    }

    return new Response("Method Not Allowed", { status: 405 });
  };

  return {
    url: `${origin}/dav/hutao`,
    files,
    restore: () => {
      globalThis.fetch = originalFetch;
    },
  };
}

async function waitFor(predicate, timeoutMs = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 35));
  }
  throw new Error("Timed out waiting for condition");
}

test("WebDAV remote sync supports UI config, connection test, 10-version retention, legacy read, and change auto-sync", async () => {
  const dav = installMockWebDavFetch({ username: "hutao", password: "secret-password" });
  const dir = mkdtempSync(join(tmpdir(), "hutao-remote-test-"));
  const dbPath = join(dir, "wallet.sqlite");
  const app = Fastify({ logger: false, ajv: { customOptions: { removeAdditional: false, coerceTypes: false } } });
  const { sqlite } = openMigratedDatabase(dbPath);
  registerWalletRoutes(app, sqlite, () => undefined, dbPath, {
    changeDebounceMs: 80,
    pollIntervalMs: 60_000,
  });

  try {
    await app.ready();

    // Pre-populate 10 historical snapshots + 1 legacy single-file backup in WebDAV
    for (let index = 1; index <= 10; index++) {
      const sec = String(index).padStart(2, "0");
      dav.files.set(`hutao-20261201-1000${sec}.json`, {
        content: JSON.stringify({ version: 1, exportedAt: `2026-12-01T02:00:${sec}.000Z`, resources: {} }),
        updatedAt: new Date(`2026-12-01T02:00:${sec}.000Z`),
      });
    }
    dav.files.set("hutaowallet.json", {
      content: JSON.stringify({ version: 1, exportedAt: "2026-11-20T00:00:00.000Z", resources: {} }),
      updatedAt: new Date("2026-11-20T00:00:00.000Z"),
    });

    // 1. Test connection with unsaved form config (wrong password fails, right password succeeds)
    const badTest = await app.inject({
      method: "POST",
      url: "/api/v1/wallet-archives/remote/webdav/test",
      payload: { config: { url: dav.url, username: "hutao", password: "wrong" } },
    });
    assert.equal(badTest.statusCode, 502);

    const okTest = await app.inject({
      method: "POST",
      url: "/api/v1/wallet-archives/remote/webdav/test",
      payload: { config: { url: dav.url, username: "hutao", password: "secret-password" } },
    });
    assert.equal(okTest.statusCode, 200, okTest.body);
    assert.equal(okTest.json().count, 11);

    // 2. Save WebDAV config in UI with autoSync = off first; password must not leak in status response
    const saved = await app.inject({
      method: "PUT",
      url: "/api/v1/wallet-archives/remote/webdav/config",
      payload: {
        autoSync: "off",
        config: { url: dav.url, username: "hutao", password: "secret-password" },
      },
    });
    assert.equal(saved.statusCode, 200, saved.body);
    const savedJson = saved.json();
    assert.equal(savedJson.retentionCount, 10);
    assert.equal(savedJson.remotes.webdav.configured, true);
    assert.equal(savedJson.remotes.webdav.source, "ui");
    assert.equal(savedJson.remotes.webdav.config.hasPassword, true);
    assert.equal("password" in savedJson.remotes.webdav.config, false);

    // 3. Updating config with keepPassword preserves stored password
    const updatedKeep = await app.inject({
      method: "PUT",
      url: "/api/v1/wallet-archives/remote/webdav/config",
      payload: {
        keepPassword: true,
        config: { url: dav.url, username: "hutao", password: "" },
      },
    });
    assert.equal(updatedKeep.statusCode, 200, updatedKeep.body);
    assert.equal(updatedKeep.json().remotes.webdav.config.hasPassword, true);

    // 4. Manual sync uploads new snapshot and prunes oldest snapshot so only 10 timestamped versions remain (+ legacy file untouched)
    const synced = await app.inject({
      method: "POST",
      url: "/api/v1/wallet-archives/remote/webdav/sync",
      payload: {},
    });
    assert.equal(synced.statusCode, 200, synced.body);
    assert.equal(synced.json().uploaded, true);
    assert.equal(synced.json().pruned, 1);

    const listed = await app.inject({ method: "GET", url: "/api/v1/wallet-archives/remote/webdav/backups" });
    assert.equal(listed.statusCode, 200, listed.body);
    const backups = listed.json().backups;
    const snapshots = backups.filter((item) => !item.legacy);
    assert.equal(snapshots.length, 10);
    assert.equal(snapshots.some((item) => item.name === "hutao-20261201-100001.json"), false);
    assert.equal(backups.at(-1).name, "hutaowallet.json");
    assert.equal(backups.at(-1).legacy, true);

    // 5. Download specific remote snapshot and reject path traversal
    const downloaded = await app.inject({
      method: "GET",
      url: `/api/v1/wallet-archives/remote/webdav/backups/${encodeURIComponent(snapshots[0].name)}`,
    });
    assert.equal(downloaded.statusCode, 200);
    assert.equal(JSON.parse(downloaded.json().content).version, 1);

    const badName = await app.inject({
      method: "GET",
      url: "/api/v1/wallet-archives/remote/webdav/backups/..%2Fsecret.json",
    });
    assert.equal(badName.statusCode, 404);

    // 6. Enable autoSync = "change" and patch wallet -> automatically uploads new snapshot after debounce
    const enableAuto = await app.inject({
      method: "PUT",
      url: "/api/v1/wallet-archives/remote/webdav/config",
      payload: { autoSync: "change" },
    });
    assert.equal(enableAuto.statusCode, 200, enableAuto.body);

    const wallet = (await app.inject({ method: "GET", url: "/api/v1/wallet" })).json();
    const beforeFile = synced.json().fileName;
    // Wait 1.05s so timestamped snapshot filename advances by at least 1 second
    await new Promise((resolve) => setTimeout(resolve, 1050));

    const patched = await app.inject({
      method: "PATCH",
      url: "/api/v1/wallet",
      payload: {
        revision: wallet.revision,
        changes: {
          tags: [{ id: "tag-sync", name: "自动同步测试标签", color: "#E14C2E" }],
        },
      },
    });
    assert.equal(patched.statusCode, 200, patched.body);

    await waitFor(async () => {
      const st = (await app.inject({ method: "GET", url: "/api/v1/wallet-archives" })).json();
      return st.remotes.webdav.lastSyncedFile && st.remotes.webdav.lastSyncedFile !== beforeFile && !st.remotes.webdav.syncing;
    });

    const afterStatus = (await app.inject({ method: "GET", url: "/api/v1/wallet-archives" })).json();
    const autoFile = afterStatus.remotes.webdav.lastSyncedFile;
    assert.ok(autoFile && autoFile !== beforeFile);
    const autoContent = JSON.parse(dav.files.get(autoFile).content);
    assert.deepEqual(autoContent.resources.tags, [{ id: "tag-sync", name: "自动同步测试标签", color: "#E14C2E" }]);

    // Still strictly capped at 10 timestamped snapshots
    const timestampedFiles = Array.from(dav.files.keys()).filter((name) => name !== "hutaowallet.json");
    assert.equal(timestampedFiles.length, 10);

    // 7. Clear UI config resets webdav to unconfigured & autoSync = off
    const cleared = await app.inject({
      method: "PUT",
      url: "/api/v1/wallet-archives/remote/webdav/config",
      payload: { clearConfig: true },
    });
    assert.equal(cleared.statusCode, 200);
    assert.equal(cleared.json().remotes.webdav.configured, false);
    assert.equal(cleared.json().remotes.webdav.autoSync, "off");
  } finally {
    await app.close();
    sqlite.close();
    dav.restore();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("change auto-sync catches up after a wallet update during an upload", async () => {
  const releaseUpload = Promise.withResolvers();
  let uploadCount = 0;
  const dav = installMockWebDavFetch({
    username: "u",
    password: "p",
    async beforePut() {
      if (++uploadCount === 1) {
        await releaseUpload.promise;
      }
    },
  });
  const dir = mkdtempSync(join(tmpdir(), "hutao-remote-catch-up-"));
  const dbPath = join(dir, "wallet.sqlite");
  const app = Fastify();
  const { sqlite } = openMigratedDatabase(dbPath);
  const changeDebounceMs = 20;
  registerWalletRoutes(app, sqlite, () => undefined, dbPath, { changeDebounceMs, pollIntervalMs: 30 });

  try {
    const configured = await app.inject({
      method: "PUT",
      url: "/api/v1/wallet-archives/remote/webdav/config",
      payload: { autoSync: "change", config: { url: dav.url, username: "u", password: "p" } },
    });
    assert.equal(configured.statusCode, 200, configured.body);
    await waitFor(() => uploadCount === 1);

    const wallet = (await app.inject({ method: "GET", url: "/api/v1/wallet" })).json();
    const tag = { id: "tag-during-upload", name: "上传期间新增", color: "#E14C2E" };
    const updated = await app.inject({
      method: "PATCH",
      url: "/api/v1/wallet",
      payload: { revision: wallet.revision, changes: { tags: [tag] } },
    });
    assert.equal(updated.statusCode, 200, updated.body);

    // Let the debounced check run while the first upload still holds the old snapshot.
    await new Promise(resolve => setTimeout(resolve, 5 * changeDebounceMs));
    assert.equal(uploadCount, 1);
    releaseUpload.resolve();

    await waitFor(() => Array.from(dav.files.values()).some(({ content }) =>
      JSON.parse(content).resources.tags?.some(item => item.id === tag.id)), 1500);
    assert.equal(uploadCount, 2);
  } finally {
    releaseUpload.resolve();
    await app.close();
    sqlite.close();
    dav.restore();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("changing the remote destination uploads the current revision to the new WebDAV server", async () => {
  const previous = installMockWebDavFetch({ username: "u", password: "p" });
  const next = installMockWebDavFetch({ origin: "https://new-dav.example.test", username: "u", password: "p" });
  const dir = mkdtempSync(join(tmpdir(), "hutao-remote-destination-"));
  const dbPath = join(dir, "wallet.sqlite");
  const app = Fastify();
  const { sqlite } = openMigratedDatabase(dbPath);
  registerWalletRoutes(app, sqlite, () => undefined, dbPath);
  const config = (url, autoSync) => app.inject({
    method: "PUT",
    url: "/api/v1/wallet-archives/remote/webdav/config",
    payload: { autoSync, config: { url, username: "u", password: "p" } },
  });
  try {
    assert.equal((await config(previous.url, "off")).statusCode, 200);
    const sync = await app.inject({ method: "POST", url: "/api/v1/wallet-archives/remote/webdav/sync" });
    assert.equal(sync.statusCode, 200, sync.body);
    assert.equal(previous.files.size, 1);

    const saved = await config(next.url, "daily");
    assert.equal(saved.statusCode, 200, saved.body);
    await waitFor(() => next.files.size === 1);
    const oldSnapshot = JSON.parse(previous.files.values().next().value.content);
    const newSnapshot = JSON.parse(next.files.values().next().value.content);
    assert.deepEqual(newSnapshot.resources, oldSnapshot.resources);
  } finally {
    await app.close();
    sqlite.close();
    next.restore();
    previous.restore();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("remote upload prunes excess versions deterministically and validates SFTP inputs", async () => {
  const dav = installMockWebDavFetch({ username: "u", password: "p" });
  try {
    const cfg = { url: dav.url, username: "u", password: "p" };
    for (let i = 1; i <= 12; i++) {
      const name = formatSnapshotName(new Date(Date.UTC(2026, 11, 8, 3, 0, i)));
      await uploadRemoteBackup("webdav", cfg, JSON.stringify({ version: 1, index: i }), { fileName: name, retain: 10 });
    }
    assert.equal(dav.files.size, 10);
    const remaining = Array.from(dav.files.keys()).sort();
    assert.equal(remaining[0], "hutao-20261208-110003.json");
    assert.equal(remaining.at(-1), "hutao-20261208-110012.json");
  } finally {
    dav.restore();
  }

  assert.deepEqual(
    normalizeSftpInput({
      host: "192.168.1.20",
      port: 2222,
      user: "backup",
      directory: "/srv/hutao/",
      identity: "/Users/test/.ssh/id_ed25519",
      knownHosts: "",
    }),
    {
      host: "192.168.1.20",
      port: 2222,
      user: "backup",
      directory: "/srv/hutao",
      identity: "/Users/test/.ssh/id_ed25519",
      knownHosts: "",
    },
  );
  assert.throws(() =>
    normalizeSftpInput({
      host: "192.168.1.20",
      port: 22,
      user: "backup",
      directory: "/srv/../etc",
      identity: "",
      knownHosts: "",
    }),
  );
});
