import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import Fastify from "fastify";
import { registerStaticWeb } from "../server/dist/staticWeb.js";

test("static web hosting serves dist assets safely without interfering with /api routes", async () => {
  const dir = mkdtempSync(join(tmpdir(), "hutao-static-"));
  const distDir = join(dir, "dist");
  const assetsDir = join(distDir, "assets");
  mkdirSync(assetsDir, { recursive: true });
  writeFileSync(join(dir, "secret.txt"), "top-secret");
  writeFileSync(join(distDir, "index.html"), "<!doctype html><title>HuTao</title>");
  writeFileSync(join(assetsDir, "app-abc123.js"), "console.log('ok')");

  const app = Fastify({ logger: false });
  app.get("/api/v1/ping", async () => ({ ok: true }));
  const registeredDir = registerStaticWeb(app, distDir);
  assert.ok(registeredDir);

  try {
    const ping = await app.inject({ method: "GET", url: "/api/v1/ping" });
    assert.equal(ping.statusCode, 200);
    assert.deepEqual(ping.json(), { ok: true });

    const missingApi = await app.inject({ method: "GET", url: "/api/v1/not-exists" });
    assert.equal(missingApi.statusCode, 404);
    assert.equal(missingApi.json().error, "Not Found");

    const root = await app.inject({ method: "GET", url: "/" });
    assert.equal(root.statusCode, 200);
    assert.match(root.headers["content-type"], /text\/html/);
    assert.equal(root.headers["cache-control"], "no-cache");
    assert.match(root.body, /HuTao/);

    const asset = await app.inject({ method: "GET", url: "/assets/app-abc123.js" });
    assert.equal(asset.statusCode, 200);
    assert.match(asset.headers["content-type"], /javascript/);
    assert.match(asset.headers["cache-control"], /immutable/);
    assert.equal(asset.body, "console.log('ok')");

    const missingAsset = await app.inject({ method: "GET", url: "/assets/missing.js" });
    assert.equal(missingAsset.statusCode, 404);

    const traversal = await app.inject({ method: "GET", url: "/..%2Fsecret.txt" });
    assert.equal(traversal.statusCode, 404);

    const spaFallback = await app.inject({ method: "GET", url: "/main" });
    assert.equal(spaFallback.statusCode, 200);
    assert.match(spaFallback.body, /HuTao/);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
