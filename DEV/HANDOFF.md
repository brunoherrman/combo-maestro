# Active Handoff

This file should stay small. Refresh it after substantive work or run `orquestrador-maestro compact-worklog`.

## Snapshot

- Updated: 2026-09-10T16:26:05.157Z
- Read order: `INDEX.md` -> `HANDOFF.md` -> `CONTEXT.md` -> `SPECS/ACTIVE.md`
- Active spec: `SPECS/ACTIVE.md`
- Verification source: `VERIFY.md`
- Worklog archive: `HANDOFFS/WORKLOG_ARCHIVE.md`

## Latest Work

- Entry: 2026-09-10 - 5 melhorias destravadas pelo core 0.3.x (combo 0.13.0)
- Spec: "faca tudo" — aproveitar o surface novo do 0.3.x
- Changed: #3 delegacao por classe de risco (template, reinjetado); #1 `combo-maestro update` (`src/update.js`) reaplica nucleo+reinjeta+verify atomico (targets = enum fechado, combo-as-target inviavel); #4 `combo-maestro compact-worklog` (`src/compact.js`) newest-first-aware, nao toca HANDOFF; #2 audit mostra staleness via `version --check`; #5 stale-check segue combo-only (core = 0 cobertura de processo-em-RAM). package 0.12.0->0.13.0
- Diagnostico Codex lento: NAO e o orquestrador (telemetria off, contrato minusculo) — bloat do `~/.codex` (`thread_history_1.sqlite` 2.1GB + `logs_2.sqlite` 1GB). luna/sol a esclarecer
- Verified: `npm test` **22/22**; smoke real de `update` (exit 0) e `compact-worklog`; `check-dev-gates --architectural` PASSA; blocos 1/1; hooks 76/80; riskClasses no rules.md instalado
- Risks: WORKLOG newest-first vs gate/compact newest-last do core (2x mordeu) -> toda entrada precisa de `Next context:`; usar SO `combo-maestro compact-worklog`; bridge-para-audit ate runtime service
- Next context: esclarecer luna/sol; limpar bloat do ~/.codex; bridge no audit; publicar 0.13.0 quando quiser

## Recent Entries

- 2026-09-10 - 5 melhorias destravadas pelo core 0.3.x (combo 0.13.0)
- 2026-09-10 - core 0.3.3 (upgrade + sync + arch-first adotado)
- 2026-09-04 - delegacao ask-first + statusline de quota (5h/7d)
