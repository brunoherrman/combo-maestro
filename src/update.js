"use strict";

const { spawnSync } = require("node:child_process");
const { shellCommandLine } = require("./lib.js");
const install = require("./install.js");
const verify = require("./verify.js");

// Run a core CLI command through a single pre-quoted shell line. npm installs the
// core as a Windows .cmd shim, so spawnSync needs shell:true, and shell:true with
// an args array is unescaped (DEP0190) — shellCommandLine returns the safe line.
function runCore(args, { capture = false } = {}) {
  const line = shellCommandLine("orquestrador-maestro", args);
  return spawnSync(line, {
    shell: true,
    encoding: "utf8",
    stdio: capture ? "pipe" : "inherit"
  });
}

// The core's `install`/`update` regenerate ~/.orquestrador/rules.md and hooks.md
// from template and WIPE any injected block — reconfirmed on core 0.3.3 (the
// 0.3.0 "unknown markers preserved" applies to tool-profile targets, not these
// two core templates). So the documented ritual (core install -> combo install
// -> both verifies) must run after every core reinstall. This command makes it
// atomic instead of a manual sequence the maestro can forget half of.
//
// npm itself stays the user's call: a global `npm install -g` is network-heavy
// and outside combo's contract, so we only surface staleness and print the exact
// command. This wrapper owns the reinjection, which is the actual footgun.
function update(options) {
  console.log("== combo-maestro update — reaplica o nucleo e reinjeta os blocos COMBO ==\n");

  // 1) Staleness check (informational). `version --check` landed in core 0.2.7.
  const check = runCore(["version", "--check"], { capture: true });
  const checkOut = (check.stdout || "") + (check.stderr || "");
  process.stdout.write(checkOut.trim() ? checkOut.trim() + "\n" : "");
  const stale = /atualiz|desatualiz|dispon|newer|update available/i.test(checkOut) &&
    !/ja esta atualizada|already.*up.?to.?date|== latest/i.test(checkOut);
  if (stale) {
    console.log("\n! Nucleo aparenta estar desatualizado. Atualize o pacote npm ANTES (sua chamada):");
    console.log("  npm install -g @iapro/orquestrador-maestro-cli@latest");
    console.log("  depois rode este comando de novo.\n");
  }

  // 2) Re-apply the core home files (backs up automatically; wipes COMBO blocks).
  console.log("-> orquestrador-maestro install");
  const coreInstall = runCore(["install"]);
  if (coreInstall.status !== 0) {
    throw new Error("orquestrador-maestro install falhou; blocos COMBO NAO reinjetados");
  }

  // 3) Re-inject the COMBO blocks the core just wiped.
  console.log("\n-> combo-maestro install (reinjecao dos blocos)");
  install(options);

  // 4) Verify both layers so a broken state never passes silently.
  console.log("\n-> verificacao");
  verify(options);
  const coreVerify = runCore(["verify"]);
  if (coreVerify.status !== 0) {
    throw new Error("orquestrador-maestro verify falhou apos a reinjecao");
  }

  console.log("\nPronto. Nucleo reaplicado, blocos COMBO reinjetados, ambos verify passam.");
}

module.exports = update;
