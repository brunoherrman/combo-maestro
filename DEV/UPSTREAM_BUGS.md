# Bugs para reportar ao Orquestrador Maestro

Repo: https://github.com/IAPro-Community/Orquestrador-Maestro

Dois bugs de Windows encontrados no upgrade 0.3.5 → 1.1.1 em 2026-11-28. Ambos com
reprodução e correção. Prontos para colar como issues separadas.

---

## Issue 1 — `orquestrador-maestro update` destrói o próprio shim npm no Windows

**Versão:** 1.1.1 (instalada globalmente via npm)
**Plataforma:** Windows 11, Node v24.13.0, npm 11.14.1
**Severidade:** alta — deixa a CLI inutilizável após um `update` bem-sucedido

### Comportamento observado

Depois de rodar `orquestrador-maestro update`, a CLI desaparece do PATH:

```
$ orquestrador-maestro --version
bash: orquestrador-maestro: command not found
```

O pacote fica listado com a versão vazia:

```
$ npm ls -g --depth=0
+-- @iapro/orquestrador-maestro-cli@
```

E o diretório global do npm fica com os shims presos em nome temporário:

```
.orquestrador-maestro-DLIuM83t
.orquestrador-maestro.cmd-NYLb59HG
.orquestrador-maestro.ps1-sGcUXi5q
```

Nenhum `orquestrador-maestro`, `orquestrador-maestro.cmd` ou `.ps1` definitivo é recriado.

### Causa

`runCliUpdate` em `bin/orquestrador-maestro.js` roda

```js
npm install -g <self>@latest --force --prefer-online
```

de dentro do processo que está executando **através do shim desse mesmo pacote**. No
Windows o `.cmd` em execução está travado pelo sistema de arquivos, então o npm renomeia
os shims antigos para `.<nome>-<rand>` (staging) e não consegue gravar os novos. O rename
final nunca acontece e o pacote fica sem binário.

### Reprodução

1. Instalar globalmente no Windows: `npm install -g @iapro/orquestrador-maestro-cli@1.1.1`
2. Rodar `orquestrador-maestro update`
3. Rodar `orquestrador-maestro --version` → `command not found`

### Correção sugerida

A auto-atualização não deveria rodar através do shim que está sendo substituído. Opções:

- No Windows, re-executar o passo de npm num processo desacoplado (ex.: `detached` +
  `unref`) que só rode depois do processo atual sair; ou
- Chamar o npm via `node <caminho-do-cli>` em vez do shim, ou
- Fazer o `update` **não** auto-instalar por padrão e exigir opt-in, deixando o passo de
  npm com o usuário (é o que a própria `docs/migration-v1.md` já documenta na sequência
  `npm install -g ... && orquestrador-maestro update`), ou
- Detectar `win32` e avisar em vez de tentar.

### Contorno

A flag que já existe no código resolve:

```
ORQUESTRADOR_MAESTRO_SKIP_CLI_UPDATE=1 orquestrador-maestro update
```

Ela está em `bin/orquestrador-maestro.js` (`runCliUpdate` retorna `null` quando vale `"1"`),
mas não aparece em `--help` nem na documentação de migração. Valeria documentá-la.

### Reparo depois de cair nisso

```
# apagar as sobras em %APPDATA%\npm
rm .orquestrador-maestro-*  .orquestrador-maestro.cmd-*  .orquestrador-maestro.ps1-*
npm install -g @iapro/orquestrador-maestro-cli@1.1.1
```

---

## Issue 2 — quarentena de skill com reparse point trava todo `install`/`update` seguinte

**Versão:** 1.1.1
**Plataforma:** Windows 11
**Severidade:** alta — estado irrecuperável sem intervenção manual fora da CLI

### Comportamento observado

```
Refusing to replace a directory containing a reparse point:
C:\Users\<user>\.orquestrador\skill-library\disabled-native\claude\20261128-133119\browser-automation
No C:\Users\<user>\AppData\Roaming\npm\node_modules\@iapro\orquestrador-maestro-cli\scripts\install.ps1:260
+         throw "Refusing to replace a directory containing a reparse p ...
```

`install`/`update` aborta com status 1.

### Causa

Loop entre dois comportamentos que, isolados, são corretos:

1. O sync de skills **quarentena** uma skill nativa que não está em `allowDirectories`
   (`SKILL_INSTALL_POLICY.json`), movendo-a para
   `skill-library/disabled-native/<cliente>/<stamp>/`.
2. O `install.ps1:260` **recusa**, por segurança, substituir um diretório que contenha
   reparse point — correto, senão apagaria através do link.

Quando a skill quarentenada **é** um symlink, a quarentena passa a conter um reparse point,
e o próximo run bate na recusa. Pior: cada run cria uma quarentena nova com stamp novo,
então o estado nunca se resolve sozinho — toda execução seguinte falha.

No caso real, `~/.claude/skills/browser-automation` era um symlink para
`~/.codegpt/skills/browser-automation` (outro produto instalou a skill por link).

### Reprodução

1. Criar um symlink de diretório dentro de uma raiz nativa de skills, ex.:
   `~/.claude/skills/minha-skill -> <qualquer dir fora da árvore>`
2. Rodar `orquestrador-maestro install` (ou `update`) → a skill é quarentenada
3. Rodar `orquestrador-maestro install` de novo → falha com "Refusing to replace a
   directory containing a reparse point", e segue falhando indefinidamente

### Correção sugerida

A recusa deve proteger o **alvo**, não travar o fluxo. Opções:

- Ao quarentenar, não mover o reparse point: resolver o link e copiar o conteúdo, ou
  registrar o link num manifesto e removê-lo em vez de movê-lo.
- Ao encontrar reparse point dentro da **própria** área de quarentena (que é artefato do
  core, não do usuário), remover apenas o link — nunca seguir — em vez de abortar.
- No mínimo: mensagem de erro acionável, dizendo qual link remover e que a quarentena é
  descartável; hoje o usuário não tem como saber que basta mover aquela pasta.

### Contorno

Mover a pasta de quarentena para fora de `~/.orquestrador` (mover, não apagar — preserva
o symlink sem segui-lo e não toca no alvo):

```
mv ~/.orquestrador/skill-library/disabled-native/claude/<stamp> ~/algum-lugar-fora/
```

Depois disso o `update` roda limpo. Volta a acontecer se um symlink reaparecer numa raiz
nativa de skills.

---

## Issue 3 — `update` apaga conteúdo adicionado pelo usuário em `rules.md` / `hooks.md`, de forma intermitente

**Versão:** 1.2.1
**Plataforma:** Windows 11, Node v24.13.0, npm 11.14.1
**Severidade:** alta — perda silenciosa de conteúdo do usuário, sem aviso e sem erro

### Cenário

`~/.orquestrador/rules.md` é o contrato lido pelas ferramentas de IA. É comum acrescentar
ali uma seção própria — convenções do time, exceções locais, notas de projeto.

### Comportamento esperado

`update` preserva o que o usuário acrescentou ao arquivo, ou, se não puder preservar,
avisa. O 1.1.0 anunciou staging transacional + `MANAGED_FILES.json` justamente para
preservar customização dentro de arquivo gerenciado.

### Comportamento observado

O conteúdo acrescentado desaparece, sem mensagem de erro e sem entrada no relatório.
O arquivo é regravado a partir do template.

**E é intermitente**: uma execução preserva, a seguinte apaga. Medido acrescentando ao
final de `rules.md` uma seção simples (`## Nota minha` + um parágrafo, sem marcador
nenhum) e rodando `update` três vezes seguidas, sem mexer em mais nada entre elas:

```
rodada 1:  202 -> 202 linhas   preservou   "preserved managed customizations: 2"
rodada 2:  202 ->  99 linhas   APAGOU      "preserved managed customizations: 0"
rodada 3:   99 ->  99 linhas   (nada restava a perder)
```

O contador `preserved managed customizations: N` não acompanha o que de fato sobrevive:
já apareceu `2` em execução na qual conteúdo foi perdido.

### Reprodução

1. `npm install -g @iapro/orquestrador-maestro-cli@1.2.1`
2. Acrescentar ao final de `~/.orquestrador/rules.md`:
   ```
   ## Nota minha

   Linha de teste adicionada a mao.
   ```
3. `ORQUESTRADOR_MAESTRO_SKIP_CLI_UPDATE=1 orquestrador-maestro update --skip-desktop-plugin`
4. Conferir: o texto costuma continuar lá
5. Rodar o mesmo comando **de novo**, sem alterar nada
6. O texto sumiu e o arquivo voltou ao tamanho do template

Observado com `--skip-desktop-plugin` e `ORQUESTRADOR_MAESTRO_SKIP_CLI_UPDATE=1`, mas
nenhum dos dois tem relação com a regravação do arquivo.

### Impacto

Quem edita `rules.md` ou `hooks.md` perde a edição em algum `update` futuro, sem saber
qual. Como a execução anterior costuma preservar, a impressão é de que a customização é
suportada — até não ser.

### Correção sugerida

- Persistir o estado de "customizado" junto com o conteúdo preservado, para que a
  preservação sobreviva à execução seguinte. O alternar preserva/apaga sugere que a
  marca de customização não é regravada depois de honrada uma vez.
- Alinhar `preserved managed customizations: N` ao que realmente sobreviveu, ou removê-lo:
  hoje ele dá garantia que o arquivo não confirma.
- Na dúvida, não regravar: avisar e deixar o arquivo como está.

---

## Issue 4 — `sync-skills.ps1` diverge entre o passo de plano e o de aplicação

**Versão:** 1.2.1
**Plataforma:** Windows 11
**Severidade:** média — aborta o sync no meio; o `update` segue adiante e deixa os
manifestos de skills incompletos

### Comportamento observado

Em toda execução de `update`:

```
Sync plan did not include agents|plan.
No C:\Users\<user>\.orquestrador\sync-skills.ps1:393 caractere:65
+ ... insKey($actionKey)) { throw "Sync plan did not include $actionKey." }
```

Efeito colateral: `.orquestrador-managed-skills.json` fica incompleto. Em
`~/.claude/skills` há 65 diretórios e o manifesto lista 32; em `~/.codex/skills`,
70 diretórios para 39 no manifesto. Skills claramente instaladas pelo núcleo
(`skill-stripe-integration`, `skill-supabase-rls`, …) ficam de fora.

### Causa

`sync-skills.ps1` roda duas passagens sobre `$target.AllowDirectories`: uma monta
`$appliedSyncActions`, a outra replica. Na passagem de aplicação, cada item aplicado faz
`$targetExists = $true`, o que muda o `$action` calculado para os itens seguintes. As duas
passagens então discordam, e um item que era `ok` no plano vira `copy` na aplicação — chave
ausente, `throw`.

### Correção sugerida

Calcular `$action` uma única vez e reusar, em vez de recalcular na segunda passagem; ou
tratar chave ausente como "recalcular agora" em vez de erro fatal.

---

## Issue 5 — teto de 64 diretórios por raiz nativa conta skills de terceiros

**Versão:** 1.2.1
**Severidade:** baixa — `verify` reprova uma instalação funcional

### Comportamento observado

```
Install verification failed:
  - Native skill root codex is oversized for low-token operation (70 directories > 64)
  - Native skill root claude is oversized for low-token operation (65 directories > 64)
```

O núcleo instala ~58 skills próprias. Os 6 excedentes em `.codex/skills` são nativas do
Codex (`doctor`, `code-review`, `autopilot`, `cancel`, `ask-claude`, `ask-gemini`); em
`.claude/skills`, `synced/` e um symlink de outro produto. Ou seja: o orçamento do núcleo
é consumido por diretórios que ele não instalou e não controla, e o usuário não tem como
baixar a contagem sem remover ferramentas alheias ao Orquestrador.

### Correção sugerida

Contar apenas os diretórios do manifesto (`.orquestrador-managed-skills.json`), ou
reportar as duas contagens separadamente ("58 gerenciadas / 70 totais") e aplicar o teto
só à parcela gerenciada.
