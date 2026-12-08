import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import Fastify from "fastify";
import { compareSemver, registerSystemUpdateRoutes } from "../server/dist/systemUpdate.js";

test("compareSemver orders stable and prerelease versions accurately", () => {
  assert.ok(compareSemver("0.10.0", "0.2.0") > 0);
  assert.ok(compareSemver("1.0.0", "1.0.0-beta.1") > 0);
  assert.ok(compareSemver("1.0.0-rc.2", "1.0.0-rc.1") > 0);
  assert.equal(compareSemver("v0.1.0", "0.1.0"), 0);
  assert.ok(compareSemver("0.1.0", "0.1.1") < 0);
});

test("system update routes detect newer tags, reject invalid tags, and track update job lifecycle", async () => {
  const dir = mkdtempSync(join(tmpdir(), "hutao-update-"));
  mkdirSync(join(dir, ".git"), { recursive: true });
  mkdirSync(join(dir, "server", "dist"), { recursive: true });
  const versionFile = join(dir, "server", "dist", "version.json");
  writeFileSync(versionFile, JSON.stringify({ version: "0.1.0" }));
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "hutaofortune", version: "0.1.0" }));
  writeFileSync(join(dir, "deploy.sh"), "#!/usr/bin/env bash\nexit 0\n");
  writeFileSync(join(dir, ".env.deploy"), "HUTAO_SERVICE_MANAGER=systemd\n");

  let triggeredTag = "";
  const app = Fastify({ logger: false });
  registerSystemUpdateRoutes(app, {
    projectRoot: dir,
    autoSchedule: false,
    effectiveUid: 0,
    fetchLatest: async () => ({
      tag: "v0.2.0",
      version: "0.2.0",
      url: "https://github.com/TangerineSpecter/HuTaoWallet/releases/tag/v0.2.0",
      notes: "新增系统内自动更新与优化",
      publishedAt: "2026-12-08T03:00:00.000Z",
      source: "github-release",
    }),
    triggerDeploy: ({ targetTag, logFile }) => {
      triggeredTag = targetTag;
      writeFileSync(logFile, `deploying ${targetTag}...\n`);
      return process.pid; // 模拟正在运行中的子进程
    },
  });

  try {
    const initial = await app.inject({ method: "GET", url: "/api/v1/system/update" });
    assert.equal(initial.statusCode, 200);
    const data = initial.json();
    assert.equal(data.currentVersion, "0.1.0");
    assert.equal(data.latestVersion, "0.2.0");
    assert.equal(data.latestTag, "v0.2.0");
    assert.equal(data.hasUpdate, true);
    assert.equal(data.canSelfUpdate, true);
    assert.equal(data.serviceManager, "systemd");

    // 拦截非法 tag 注入
    const badTag = await app.inject({
      method: "POST",
      url: "/api/v1/system/update/apply",
      payload: { targetTag: "v0.2.0; rm -rf /" },
    });
    assert.equal(badTag.statusCode, 422);

    // 正常触发更新
    const apply = await app.inject({
      method: "POST",
      url: "/api/v1/system/update/apply",
      payload: { targetTag: "v0.2.0" },
    });
    assert.equal(apply.statusCode, 202);
    assert.equal(triggeredTag, "v0.2.0");
    assert.equal(apply.json().job.status, "running");
    assert.match(apply.json().job.logTail, /deploying v0\.2\.0/);

    // 并发触发应返回 409
    const dup = await app.inject({
      method: "POST",
      url: "/api/v1/system/update/apply",
      payload: { targetTag: "v0.2.0" },
    });
    assert.equal(dup.statusCode, 409);

    // Git 已切换标签时，原进程仍应报告启动时的版本。
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "hutaofortune", version: "0.2.0" }));
    const whileBuilding = (await app.inject({ method: "GET", url: "/api/v1/system/update" })).json();
    assert.equal(whileBuilding.currentVersion, "0.1.0");
    assert.equal(whileBuilding.job.status, "running");

    writeFileSync(
      join(dir, ".hutao-runtime", "update-state.json"),
      JSON.stringify({ status: "running", targetTag: "v0.2.0", startedAt: "2026-12-08T03:00:00.000Z", runnerPid: 999999 })
    );

    const interrupted = (await app.inject({ method: "GET", url: "/api/v1/system/update" })).json();
    assert.equal(interrupted.job.status, "failed");
    assert.equal(interrupted.hasUpdate, true);

    const stateFile = join(dir, ".hutao-runtime", "update-state.json");
    writeFileSync(stateFile, JSON.stringify({ status: "manual_restart_required", targetTag: "v0.2.0" }));
    const beforeRestart = (await app.inject({ method: "GET", url: "/api/v1/system/update" })).json();
    assert.equal(beforeRestart.job.status, "manual_restart_required");

    const oldBuild = Fastify();
    registerSystemUpdateRoutes(oldBuild, { projectRoot: dir, autoSchedule: false, fetchLatest: async () => null });
    try {
      const current = (await oldBuild.inject("/api/v1/system/update")).json();
      assert.equal(current.currentVersion, "0.1.0");
      assert.equal(current.job.status, "manual_restart_required");
    } finally {
      await oldBuild.close();
    }

    writeFileSync(versionFile, JSON.stringify({ version: "0.2.0" }));
    const restarted = Fastify();
    registerSystemUpdateRoutes(restarted, {
      projectRoot: dir,
      autoSchedule: false,
      fetchLatest: async () => null,
    });
    try {
      const afterRestart = (await restarted.inject({ method: "GET", url: "/api/v1/system/update" })).json();
      assert.equal(afterRestart.currentVersion, "0.2.0");
      assert.equal(afterRestart.job.status, "succeeded");
    } finally {
      await restarted.close();
    }
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("systemd updates for a regular service user direct the operator to the terminal before checkout", async () => {
  const dir = mkdtempSync(join(tmpdir(), "hutao-update-systemd-"));
  mkdirSync(join(dir, ".git"));
  writeFileSync(join(dir, "deploy.sh"), "#!/usr/bin/env bash\nexit 0\n");
  writeFileSync(join(dir, ".env.deploy"), "HUTAO_SERVICE_MANAGER=systemd\n");
  const app = Fastify();
  registerSystemUpdateRoutes(app, {
    projectRoot: dir,
    autoSchedule: false,
    effectiveUid: 1000,
    fetchLatest: async () => null,
    triggerDeploy: () => assert.fail("deploy must never be started"),
  });
  try {
    const status = (await app.inject("/api/v1/system/update")).json();
    assert.equal(status.canSelfUpdate, false);
    assert.match(status.disabledReason, /终端/);
    const apply = await app.inject({
      method: "POST",
      url: "/api/v1/system/update/apply",
      payload: { targetTag: "v0.2.0" },
    });
    assert.equal(apply.statusCode, 400);
    assert.match(apply.json().message, /终端/);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
