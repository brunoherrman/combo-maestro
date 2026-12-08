### Versão ou commit

1.2.1 (npm, global)

### Ambiente

Windows 11 Pro 26200, Node v24.13.0, npm 11.14.1, PowerShell 5.1

### Passos para reproduzir

1. `npm install -g @iapro/orquestrador-maestro-cli@1.2.1`
2. Rodar `orquestrador-maestro update`
3. Observar a saída durante o sync de skills
4. Depois, comparar a quantidade de diretórios em cada raiz nativa com a quantidade de
   entradas em `.orquestrador-managed-skills.json` da mesma raiz

### Resultado esperado

O sync de skills completa sem exceção, e o manifesto por raiz registra todas as skills
que o núcleo instalou ali.

### Resultado observado

Em toda execução, o sync aborta no meio:

```
Sync plan did not include agents|plan.
No ~\.orquestrador\sync-skills.ps1:393 caractere:65
+ ... insKey($actionKey)) { throw "Sync plan did not include $actionKey." }
+                           ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
    + CategoryInfo          : OperationStopped
    + FullyQualifiedErrorId : Sync plan did not include agents|plan.
```

O `update` segue adiante e termina, mas o manifesto fica incompleto:

```
.claude/skills    65 diretórios  ->  32 entradas no manifesto
.codex/skills     70 diretórios  ->  39 entradas no manifesto
```

Faltam skills que o próprio núcleo instalou (`skill-stripe-integration`,
`skill-supabase-rls`, entre outras — cerca de 30 no total).

**Causa provável.** `sync-skills.ps1` faz duas passagens sobre
`$target.AllowDirectories`: a primeira monta `$appliedSyncActions`, a segunda replica. Na
segunda, cada item aplicado executa `$targetExists = $true`, o que altera o `$action`
calculado para os itens seguintes. As duas passagens então divergem: um item que a
primeira classificou como `ok` vira `copy` na segunda, a chave não existe no plano, e o
`throw` dispara.

**Consequência.** Em `orquestrador/bin/sync-managed-skill.js`, `cleanFromPreviousInstall`
exige uma entrada anterior no manifesto. Sem ela, quando a versão nova de uma skill
diferir da instalada, o resultado é `preserved-customization` — o núcleo assume que o
usuário editou e não atualiza. Na prática essas ~30 skills congelam na versão atual e
param de receber atualização, em silêncio. Hoje não dá sintoma porque ainda são idênticas
à fonte; aparece no primeiro release que mexer em alguma delas.

Sugestões:

- Calcular `$action` uma única vez e reusar, em vez de recalcular na segunda passagem.
- Ou tratar chave ausente como "recalcular agora", em vez de erro fatal.
- Em qualquer caso, não deixar o `update` reportar sucesso com o sync abortado no meio.
