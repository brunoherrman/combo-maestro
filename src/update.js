"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { shellCommandLine, resolveHome, readUtf8, hasBlock } = require("./lib.js");
const install = require("./install.js");
const verify = require("./verify.js");

// Run a core CLI command through a single pre-quoted shell line. npm installs the
// core as a Windows .cmd shim, so spawnSync needs shell:true, and shell:true with
// an args array is unescaped (DEP0190) — shellCommandLine returns the safe line.
function runCore(args, { capture = false, env = null } = {}) {
  const line = shellCommandLine("orquestrador-maestro", args);
  return spawnSync(line, {
    shell: true,
    encoding: "utf8",
    stdio: capture ? "pipe" : "inherit",
    env: env ? { ...process.env, ...env } : process.env
  });
}

// Core >=1.0.1 `update` re-runs `npm install -g <self>@latest --force` from inside
// the very shim it is executing. On Windows that shim is a locked .cmd, so npm
// renames it to `.orquestrador-maestro.cmd-<rand>` and never puts the new one
// back: the binary vanishes from PATH and every later call is "command not found".
// Measured on core 1.1.1. The core's own env flag skips that self-install, and
// combo already leaves the npm step to the user, so we always set it.
const SKIP_SELF_NPM = { ORQUESTRADOR_MAESTRO_SKIP_CLI_UPDATE: "1" };

// --- version handling (pure, unit-tested) ---------------------------------

// Parse "1.2.0-rc.4" into comparable parts. Returns null for unparseable input
// so callers can fall back to the conservative (legacy) plan.
function parseVersion(text) {
  const m = /([0-9]+)\.([0-9]+)\.([0-9]+)(?:-([0-9A-Za-z.-]+))?/.exec(String(text || ""));
  if (!m) {
    return null;
  }
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    pre: m[4] ? m[4].split(".") : []
  };
}

// semver-ish compare, no dependency. A prerelease sorts BELOW its own release
// (1.2.0-rc.4 < 1.2.0) but above the previous patch (1.2.0-rc.4 > 1.1.1).
function compareVersions(a, b) {
  const va = typeof a === "string" ? parseVersion(a) : a;
  const vb = typeof b === "string" ? parseVersion(b) : b;
  if (!va || !vb) {
    return 0;
  }
  for (const key of ["major", "minor", "patch"]) {
    if (va[key] !== vb[key]) {
      return va[key] < vb[key] ? -1 : 1;
    }
  }
  if (va.pre.length === 0 && vb.pre.length === 0) {
    return 0;
  }
  if (va.pre.length === 0) {
    return 1;
  }
  if (vb.pre.length === 0) {
    return -1;
  }
  const len = Math.max(va.pre.length, vb.pre.length);
  for (let i = 0; i < len; i += 1) {
    const pa = va.pre[i];
    const pb = vb.pre[i];
    if (pa === undefined) {
      return -1;
    }
    if (pb === undefined) {
      return 1;
    }
    if (pa === pb) {
      continue;
    }
    const na = /^[0-9]+$/.test(pa);
    const nb = /^[0-9]+$/.test(pb);
    if (na && nb) {
      return Number(pa) < Number(pb) ? -1 : 1;
    }
    return pa < pb ? -1 : 1;
  }
  return 0;
}

function atLeast(version, floor) {
  return compareVersions(version, floor) >= 0;
}

// Which core command re-applies the home files, and with which flags.
//
// Core >= 1.0.1 moved the canonical path to `orquestrador-maestro update`: it is
// the command that migrates the core root, writes the timestamped backup under
// ~/.orquestrador-public-backups/ and produces update-artifacts/update-report.json.
// `install` on the 1.x line does not do the migration, so using it would leave a
// half-migrated home. On 0.x there is no `update`, so `install` stays correct.
//
// Core >= 1.1.0 auto-installs a desktop plugin unless told not to; combo has no
// use for it and an unrequested install is a side effect, so opt out.
// Pure on purpose: the test asserts the plan without touching a real core.
function coreApplyPlan(version) {
  const parsed = parseVersion(version);
  if (!parsed || !atLeast(parsed, "1.0.1")) {
    return {
      command: "install",
      args: ["install"],
      legacy: true,
      note: parsed
        ? "core 0.x/1.0.0 — `install` reaplica a home (nao existe `update` com migracao)"
        : "versao do core nao detectada — usando o caminho conservador `install`"
    };
  }
  const args = ["update"];
  if (atLeast(parsed, "1.1.0")) {
    args.push("--skip-desktop-plugin");
  }
  return {
    command: "update",
    args,
    legacy: false,
    note: "core >=1.0.1 — `update` migra a raiz, faz backup e gera update-report.json"
  };
}

// --- block measurement ----------------------------------------------------

// The core regenerating rules.md/hooks.md from template wipes any injected block.
// docs/migration-v1.md only promises that unknown *whole files* survive an update;
// it says nothing about foreign content inside a file the core manages. So we do
// not assume either way — we measure before and after and report what happened.
function blockState(options) {
  const { orquestrador } = resolveHome(options && options.homePath);
  const state = {};
  for (const name of ["rules.md", "hooks.md"]) {
    const filePath = path.join(orquestrador, name);
    state[name] = fs.existsSync(filePath) ? hasBlock(readUtf8(filePath)) : null;
  }
  return state;
}

function describeBlockState(before, after) {
  const names = Object.keys(before);
  const wiped = names.filter((n) => before[n] === true && after[n] === false);
  const kept = names.filter((n) => before[n] === true && after[n] === true);
  if (wiped.length === 0 && kept.length > 0) {
    return `nucleo PRESERVOU os blocos COMBO em ${kept.join(", ")} (reinjecao e idempotente)`;
  }
  if (wiped.length > 0) {
    return `nucleo APAGOU os blocos COMBO em ${wiped.join(", ")} (wipe confirmado nesta versao)`;
  }
  return "nenhum bloco COMBO existia antes (primeira instalacao)";
}

// --- newest backup (so the maestro can read the report / roll back) -------

function latestBackup(options) {
  const { home } = resolveHome(options && options.homePath);
  const dir = path.join(home, ".orquestrador-public-backups");
  if (!fs.existsSync(dir)) {
    return null;
  }
  const stamps = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
  if (stamps.length === 0) {
    return null;
  }
  return path.join(dir, stamps[stamps.length - 1]);
}

// --- command --------------------------------------------------------------

// Atomic wrapper for the ritual the maestro can otherwise forget half of:
// re-apply the core -> re-inject the COMBO blocks -> verify both layers.
//
// npm itself stays the user's call: a global `npm install -g` is network-heavy
// and outside combo's contract, so we only surface staleness and print the exact
// command. This wrapper owns the reinjection, which is the actual footgun.
// `version --check` prints two labelled versions. Compare THOSE, not the prose
// around them: core 1.2.1 says "A CLI ja esta atualizada." with accents, and a
// prose regex that spells it without them reports a false "desatualizado".
// Prose is only the fallback for a core too old to print both numbers.
function isStale(checkOut) {
  const text = String(checkOut || "");
  const installed = /instalada\s*:\s*v?([0-9][^\s]*)/i.exec(text) ||
    /installed\s*:\s*v?([0-9][^\s]*)/i.exec(text);
  const published = /publicada[^:]*:\s*v?([0-9][^\s]*)/i.exec(text) ||
    /(?:latest|published)[^:]*:\s*v?([0-9][^\s]*)/i.exec(text);
  if (installed && published) {
    const a = parseVersion(installed[1]);
    const b = parseVersion(published[1]);
    if (a && b) return compareVersions(a, b) < 0;
  }
  // Fallback: prose only. Accent-tolerant on the negative side.
  return /atualiz|desatualiz|dispon|newer|update available/i.test(text) &&
    !/j[áa]\s+est[áa]\s+atualizada|already.*up.?to.?date|== latest/i.test(text);
}

// Core 1.2.x `verify` enforces a 64-directory budget per native skill root
// (scripts/verify-install.ps1). That budget counts every skill in the root,
// including ones no orquestrador product installed — Codex's own `doctor`,
// `code-review`, etc. Combo's contract is the COMBO blocks, not the user's
// skill inventory, so a failure that is ONLY the budget must not fail combo's
// update. Anything else still hard-fails.
const CORE_VERIFY_ADVISORY = /oversized for low-token operation|maxDirectories/i;

function splitCoreVerifyFailures(output) {
  const lines = String(output || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => /^[-*]\s+/.test(l))
    .map((l) => l.replace(/^[-*]\s+/, ""));
  const blocking = [];
  const advisory = [];
  for (const line of lines) {
    (CORE_VERIFY_ADVISORY.test(line) ? advisory : blocking).push(line);
  }
  // A non-zero exit with nothing parseable is unexplained — treat as blocking.
  if (!blocking.length && !advisory.length) {
    blocking.push("verify do nucleo saiu com status != 0 sem detalhar o motivo");
  }
  return { blocking, advisory };
}

function update(options) {
  console.log("== combo-maestro update — reaplica o nucleo e reinjeta os blocos COMBO ==\n");

  // 1) Staleness check (informational). `version --check` landed in core 0.2.7.
  const check = runCore(["version", "--check"], { capture: true });
  const checkOut = (check.stdout || "") + (check.stderr || "");
  process.stdout.write(checkOut.trim() ? checkOut.trim() + "\n" : "");
  const stale = isStale(checkOut);
  if (stale) {
    console.log("\n! Nucleo aparenta estar desatualizado. Atualize o pacote npm ANTES (sua chamada):");
    console.log("  npm install -g @iapro/orquestrador-maestro-cli@latest --prefer-online");
    console.log("  depois rode este comando de novo.\n");
  }

  // 2) Detect the core version so we pick the right re-apply command. Prefer
  //    `--version`; fall back to the "Versao instalada: X" line of `version --check`.
  const verRes = runCore(["--version"], { capture: true });
  const verOut = ((verRes.stdout || "") + (verRes.stderr || "")).trim();
  // A missing shim is not a version we should guess around: `install` would be
  // just as unrunnable. Fail loudly with the repair, which is what fixes it.
  if (/command not found|n[aã]o (?:e|é) reconhecido|not recognized/i.test(verOut)) {
    throw new Error(
      "a CLI do nucleo nao esta no PATH (shim global quebrado).\n" +
      "Isso acontece quando o `update` do nucleo se auto-reinstala pelo npm no Windows.\n" +
      "Repare com:\n" +
      "  npm install -g @iapro/orquestrador-maestro-cli@latest\n" +
      "e apague sobras `.orquestrador-maestro*-<rand>` em %APPDATA%\\npm, se houver."
    );
  }
  const coreVersion = parseVersion(verOut)
    ? verOut
    : (/instalada[^0-9]*([0-9][^\s]*)/i.exec(checkOut) || [])[1] || "";
  const plan = coreApplyPlan(coreVersion);
  console.log(`\nNucleo detectado: ${coreVersion || "desconhecido"}`);
  console.log(`Plano: ${plan.note}`);

  // 3) Re-apply the core home files, measuring whether the blocks survive.
  const before = blockState(options);
  console.log(`\n-> orquestrador-maestro ${plan.args.join(" ")}`);
  if (!plan.legacy) {
    console.log("   (ORQUESTRADOR_MAESTRO_SKIP_CLI_UPDATE=1 — sem auto-npm, preserva o shim)");
  }
  const coreApply = runCore(plan.args, { env: plan.legacy ? null : SKIP_SELF_NPM });
  if (coreApply.status !== 0) {
    throw new Error(
      `orquestrador-maestro ${plan.command} falhou (status ${coreApply.status}); ` +
      "blocos COMBO NAO reinjetados. Nada foi alterado pelo combo."
    );
  }
  const after = blockState(options);
  console.log(`\n   ${describeBlockState(before, after)}`);

  const backup = latestBackup(options);
  if (backup && !plan.legacy) {
    console.log(`   backup do nucleo: ${backup}`);
    console.log(`   relatorio: ${path.join(backup, "update-artifacts", "update-report.json")}`);
    console.log("   reverter: orquestrador-maestro rollback --list / --to <STAMP>");
  }

  // 4) Re-inject the COMBO blocks (idempotent: a no-op if the core kept them).
  console.log("\n-> combo-maestro install (reinjecao dos blocos)");
  try {
    install(options);
  } catch (err) {
    throw new Error(
      `reinjecao falhou: ${err.message}\n` +
      "Se o motivo for o teto de linhas do hooks.md, o template base do nucleo cresceu: " +
      "encurte templates/bracal-curation.hooks.md (nunca o arquivo instalado) e rode de novo."
    );
  }

  // 5) Verify both layers so a broken state never passes silently.
  console.log("\n-> verificacao");
  verify(options);
  const coreVerify = runCore(["verify"], { capture: true });
  const coreVerifyOut = (coreVerify.stdout || "") + (coreVerify.stderr || "");
  if (coreVerifyOut.trim()) process.stdout.write(coreVerifyOut.trimEnd() + "\n");

  if (coreVerify.status !== 0) {
    const { blocking, advisory } = splitCoreVerifyFailures(coreVerifyOut);
    if (blocking.length) {
      throw new Error(
        "orquestrador-maestro verify falhou apos a reinjecao:\n  - " + blocking.join("\n  - ")
      );
    }
    console.log("\n! verify do nucleo reprovou, mas so em itens fora do contrato do combo:");
    for (const line of advisory) console.log("  - " + line);
    console.log(
      "  Os blocos COMBO estao intactos (verify do combo passou acima).\n" +
      "  O teto de diretorios por raiz nativa e politica do nucleo " +
      "(verify-install.ps1, maxDirectories=64) e conta skills de terceiros."
    );
    console.log("\nPronto. Nucleo reaplicado e blocos COMBO reinjetados (com ressalva acima).");
    return;
  }

  console.log("\nPronto. Nucleo reaplicado, blocos COMBO reinjetados, ambos verify passam.");
}

module.exports = update;
module.exports.parseVersion = parseVersion;
module.exports.compareVersions = compareVersions;
module.exports.coreApplyPlan = coreApplyPlan;
module.exports.describeBlockState = describeBlockState;
module.exports.isStale = isStale;
module.exports.splitCoreVerifyFailures = splitCoreVerifyFailures;
