# Worklog Archive

Older worklog entries moved out of `DEV/WORKLOG.md` by `compact-worklog`.

Read `DEV/HANDOFF.md` and the retained `DEV/WORKLOG.md` entries before opening this archive.

## 2026-09-03 - memory harvest v1 (cross-session synthesis, lexical)

- Spec: implementar `memory harvest` (decisao do maestro: construir com defaults, aditivo, sem atrapalhar o orquestrador)
- Changed: `cmdHarvest` em `src/memory.js` — le os ultimos N transcripts `.jsonl` do Claude Code (`~/.claude/projects/<slug>/`, slug = abspath com [:\/ espaco]->-), extrai turnos do USUARIO com sinal (correcao/decisao/fix, regex PT+EN), filtra conteudo injetado `<...>`/slash-commands/acks curtos, dedup por texto normalizado e por id ja existente, propose-only (--apply/--pick grava). Flags novas --last/--transcripts no bin; help/README/roteador atualizados
- Changed: `redactSnippet` mascara home/username em path (C:\Users\x, /home/x, /Users/x, os.homedir) e tokens (sk-/xai-/ghp_/gho_/AKIA/hex>=32) ANTES de propor, no snippet E no id. Guard de privacidade exigido pela natureza do transcript
- Verified: `npm test` 17/17 (2 casos novos: harvest propoe sinal + filtra ruido + redige + dir ausente exit 2; redactSnippet unit); smoke nos transcripts reais deste projeto confirmou extracao e mascaramento do path pessoal vazado
- Aditivo confirmado: harvest NAO injeta linha de hooks (comando on-demand) -> zero impacto no orcamento de 80 linhas e zero toque no orquestrador
- Risks: lexical = ruidoso por design (o smoke real mostrou candidatas-ruido); mitigacao e propose-only + revisao humana + redacao. Afinar sinais se incomodar
- Next context: opcional wire de auto-propor no session-end (custaria 1 linha de hooks); publicar 0.11.0 quando o maestro quiser

## 2026-07-01 - revisão de contrato e cobertura

- Spec: corrigir problemas encontrados na revisão anterior
- Changed: README reescrito; `init-entrypoint` completado com `HANDOFF` e `VERIFY`; testes de CLI adicionados; help atualizado
- Verified: `npm test`
- Risks: `curate`, `budget` e `stale-check` ainda têm cobertura indireta, não dedicada
- Next context: acompanhar releases do núcleo e reinjetar os blocos COMBO após cada atualização

## 2026-07-16 - adaptação ao Orquestrador 0.1.3 (Grok)

- Spec: atualizar núcleo Orquestrador para 0.1.3 (via GitHub, não publicado no npm) e adaptar combo
- Núcleo: instalado 0.1.3 do GitHub main (installer + `install-grok-orquestrador.ps1`); backup criado pelo installer; skills novas `skill-lgpd-brasil` e `skill-optimize-images`; Grok CLI integrado (`~/.grok/config.toml`)
- Changed: broker `grok` (in-session, tier `grok-code-fast-1`) em `delegate.js`; detecção `GROK_HOME`/`XAI_API_KEY`; linha Grok no template de delegação, README e help do bin; versão 0.8.0 -> 0.9.0
- Blocos COMBO reinjetados em `rules.md`/`hooks.md` (estavam ausentes após reinstalação do núcleo)
- Verified: `npm test` (EXIT=0); `delegate --cli grok` redireciona in-session; `combo-maestro verify` passou; Grok presente no `rules.md` instalado
- Risks: Grok CLI é sempre metrado por API xAI — mantido in-session por design; msg genérica de redirect diz "assinatura" (corrigido no texto `how` específico)
- Next context: monitorar releases do núcleo e reinjetar os blocos COMBO após cada atualização

## 2026-07-28 - núcleo no Unreleased e alinhamento com PERSISTENCE.md

- Spec: aplicar o bloco `Unreleased` (2026-07-28), que só existe em GitHub main, e adaptar o combo ao contrato `PERSISTENCE.md`
- Núcleo: clone `8910530` (`git clone -c core.longpaths=true` resolveu o estouro de path dos schemas ooxml; não precisou de `-SkipCommunitySkills`) + `scripts/install.ps1 -InstallToolProfiles -Force` (rodado pelo usuário; o classificador de permissões bloqueia `-Force`)
- Achado: os verificadores do main exigem `orquestrador/PERSISTENCE.md` presente E citado em cada entrypoint, então `-InstallToolProfiles` deixou de ser opcional
- Achado: `~/.claude/CLAUDE.md` era o template padrão sem customização e o novo é superset (adiciona `PERSISTENCE.md` + regra de reidratação), então a sobrescrita não custou nada — conferido antes de rodar
- Changed: bloco de session-start em `templates/bracal-delegation.rules.md` passou a delegar a ORDEM de leitura ao `PERSISTENCE.md` (evita fonte dupla de verdade) e manter só o gatilho automático, read-once, "não pergunte" e a exceção destrutiva; fallback preservado quando `PERSISTENCE.md` não existe; README com seção nova; versão 0.9.1 -> 0.9.2
- Verified: `scripts/verify-install.ps1` do main passou; `doctor` com `IssueCount: 0` e zero `Healthy: false`; hooks 76/80; `PERSISTENCE.md` citado em claude/codex/cursor/gemini/AGENTS global; skill `improve-codebase-architecture` instalada em `skill-library/community-skills/`; `combo-maestro verify` passou; `npm test` 6/6
- Risks: margem de hooks segue 4 linhas (estimativa anterior de 8 estava errada; a base do main dá o mesmo total instalado). RFC 0002 (`ai-memory`) ainda é proposta — nada a fazer no combo.
- Next context: monitorar releases do núcleo e reinjetar os blocos COMBO após cada atualização
