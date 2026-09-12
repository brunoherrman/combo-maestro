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
