# Verify

## Latest Verification

- Date: 2026-09-10
- Scope: combo 0.13.0 — 5 melhorias do core 0.3.x (delegação por risco, `update`, `compact-worklog`, audit version-check, reauditoria stale-check)

## Commands

- `npm update -g @iapro/orquestrador-maestro-cli`
- `orquestrador-maestro update`
- `combo-maestro install`
- `combo-maestro verify`
- `orquestrador-maestro verify`
- `orquestrador-maestro doctor`
- `npm test`

## Outcome

- Passed: `npm test` **22/22** exit 0 (novos: planCompaction nas 2 ordens, compact-worklog CLI e2e + HANDOFF intacto, riskClasses no template, help anuncia update/compact); `node --check` em update.js/compact.js/bin; smoke real `combo-maestro update` (exit 0, blocos reinjetados, ambos verify passam) e `compact-worklog` (arquivou a mais velha, HANDOFF byte-identico); `check-dev-gates --architectural` **DEV gates passed**; blocos 1/1, `hooks.md` **76/80**; riskClasses no rules.md instalado (grep=1)
- Failed: nenhum
- Pending: cobertura dedicada de `curate`, broker `grok`; bridge-para-audit até o runtime service; esclarecer luna/sol + limpar bloat do `~/.codex` (2.1GB thread_history + 1GB logs)
- Nota: `orquestrador-maestro install` ainda apaga os blocos COMBO (0.3.3, medido) — use `combo-maestro update` que reaplica + reinjeta + verifica atômico. Compact do WORKLOG só via `combo-maestro compact-worklog` (newest-first-aware)
