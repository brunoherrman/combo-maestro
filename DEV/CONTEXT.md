# Current Context

## State

- Project: `combo-maestro`
- Tipo: CLI Node.js sem dependências externas
- Active handoff: `HANDOFF.md`
- Active spec: `SPECS/ACTIVE.md`
- Núcleo Orquestrador alvo: **0.3.5** (npm e instalado local; 0.3.4/0.3.5 = só manutenção/CI, sem mudança de contrato — combo intacto. Upgrade via `combo-maestro update`, dogfoodado 2026-09-12)
- Core 0.3.x = expansão grande: sistema de targets/ownership (`install-state.json`, sha256/installedBy), Runtime + bridge JSON-RPC (`bridge --stdio`), TUI/VSCode, terminals (`@xterm/headless`), telemetria opt-in (manter OFF), **Architecture First gate** por classe de risco (adotado pelo combo)
- **memory NATIVO no core (0.2.0+)**: `record/search/show/timeline/promote/stats/status/cleanup`, per-repo. Decisão do maestro: **bridge** — a mecânica FTS do combo foi aposentada; sobra só `memory harvest` alimentando o `memory record` do core. Tipos válidos: decision/discovery/implementation/risk.
- Camada aditiva: injeta blocos `<!-- COMBO-MAESTRO:BEGIN/END -->` em `~/.orquestrador/rules.md` e `hooks.md`

## Commands

- Install: `git clone` + `npm link` (não publicado no npm; `private:true`). Roda como link global desta pasta; update = `git pull`
- Development: editar direto; o link global reflete na hora
- Tests: `npm test`
- Build: não há etapa de build

## Constraints And Risks

- `~/.orquestrador/hooks.md` tem limite de 80 linhas no núcleo; hoje em 76. O bloco COMBO divide esse orçamento.
- Reinstalar ou atualizar o núcleo **sempre** apaga os blocos COMBO. Rodar `combo-maestro install` + `verify` depois. **Reconfirmado no core 0.3.3** (medido 1/1->0/0->1/1); o "unknown markers preserved" do changelog 0.3.0 é para targets de tool-profile, não para os templates rules.md/hooks.md.
- Folga do `hooks.md` caiu para **4 linhas** (76/80) no core 0.3.3 — o template base do core cresceu (base 50 + COMBO 26). Se o core crescer o template de novo, encurtar `templates/bracal-curation.hooks.md`.
- **WORKLOG é newest-FIRST; o gate/compact do core assume newest-LAST.** O `check-dev-gates` valida a ÚLTIMA seção como "latest" e exige `Next context:` nela — logo TODA entrada precisa de `Next context:`, senão a de baixo (mais velha) derruba o gate. Use `combo-maestro compact-worklog` (newest-first-aware, não toca no HANDOFF), NUNCA o `orquestrador-maestro compact-worklog` (corrompe). Já mordeu 2x.
- **combo 0.13.0**: novos comandos `update` (reaplica núcleo + reinjeta blocos + verify, atômico — mata o footgun do wipe) e `compact-worklog`. Registry de targets do core é enum fechado → combo não pode virar target próprio.
- O núcleo 0.1.18 introduziu gate estrito de `DEV/` com headings canônicos em inglês. `init-entrypoint` ainda gera o schema antigo em português e produz projetos que falham o gate.
- `context brief` (núcleo 0.1.14/0.1.18) cobre o que o `budget` do combo fazia; subseção "Budget" morta removida do hooks (2026-09-03).
- Bug de `--project-path` relativo corrigido no núcleo 0.1.20 (verificado 0.1.24). Risco encerrado.
- Núcleo 0.1.21+ trouxe `workflow-lock`/`workflow-state`; sobrepõe parcialmente `stale-check` (ver README). Decisão: manter, escopo processo-em-RAM ainda não coberto.

## Next Context

- Implementar a camada `memory` (spec em `SPECS/ACTIVE.md`): FTS-only, store global, comandos index/push/recall/link.
- Rodar `combo-maestro install` para propagar o corte do "Budget" e revalidar orçamento de 80 linhas.
