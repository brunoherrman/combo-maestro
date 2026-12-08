### Versão ou commit

1.2.1 (npm, global)

### Ambiente

Windows 11 Pro 26200, Node v24.13.0, npm 11.14.1, Codex CLI e Claude Code instalados

### Passos para reproduzir

1. `npm install -g @iapro/orquestrador-maestro-cli@1.2.1`
2. Ter, numa raiz nativa de skills, diretórios instalados por outras ferramentas — por
   exemplo as skills nativas do próprio Codex CLI (`doctor`, `code-review`, `autopilot`,
   `cancel`, `ask-claude`, `ask-gemini`)
3. Rodar `orquestrador-maestro update` ou `orquestrador-maestro verify`

### Resultado esperado

O `verify` avalia a instalação do Orquestrador. Diretórios que o Orquestrador não
instalou e não controla não deveriam reprovar a verificação dele.

### Resultado observado

```
Install verification failed:
  - Native skill root codex is oversized for low-token operation (70 directories > 64): ~\.codex\skills
  - Native skill root claude is oversized for low-token operation (65 directories > 64): ~\.claude\skills
```

O teto vem de `scripts/verify-install.ps1` (`maxDirectories = 64`, por raiz) e conta
**todos** os diretórios da raiz, não só os gerenciados.

Na instalação em questão o núcleo instalou 58 skills próprias. Os excedentes são de
terceiros:

- em `.codex/skills`: 6 skills nativas do Codex CLI (`doctor`, `code-review`,
  `autopilot`, `cancel`, `ask-claude`, `ask-gemini`)
- em `.claude/skills`: um diretório `synced/` e um symlink criado por outro produto

Ou seja, o orçamento do núcleo é consumido por diretórios que ele não instalou, e o
usuário não tem como ficar abaixo do teto sem remover ferramentas de outros fornecedores
— que continuariam recriando os diretórios de qualquer forma.

Sugestões:

- Contar apenas os diretórios registrados em `.orquestrador-managed-skills.json`.
- Ou reportar as duas contagens separadamente ("58 gerenciadas / 70 totais") e aplicar o
  teto só à parcela gerenciada.
- Se a intenção é alertar sobre custo de token do diretório inteiro, emitir aviso em vez
  de reprovar o `verify`.
