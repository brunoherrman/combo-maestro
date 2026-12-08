### Versão ou commit

1.2.1

### Ambiente

Windows 11 Pro 26200, Node v24.13.0, npm 11.14.1; cliente do bridge: IAPro Nexus 1.0.1
(windows/amd64)

### Passos para reproduzir

1. `npm install -g @iapro/orquestrador-maestro-cli@1.2.1`
2. Enviar um `initialize` ao bridge:

   ```
   echo '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}' | orquestrador-maestro bridge --stdio
   ```

3. Procurar a versão do Maestro na resposta
4. Tentar um método alternativo: `{"jsonrpc":"2.0","id":2,"method":"version.get","params":{}}`

### Resultado esperado

O `initialize` informa qual versão do Maestro está rodando, como é convenção em
handshakes JSON-RPC — tipicamente `serverInfo.version`. Um cliente precisa disso para
exibir a versão, checar compatibilidade e decidir se há atualização.

### Resultado observado

`serverInfo` traz apenas `name`:

```json
{"jsonrpc":"2.0","id":1,"result":{
  "protocolVersion":1,
  "serverInfo":{"name":"maestro-bridge"},
  "capabilities":{"subscriptions":false,"approvals":false,"contextBrief":true,
    "projectContext":true,"plansValidate":true,"projectCompose":true,
    "plansRoutePreview":true,"runsObserve":true,"runsSubmissionsRead":true,
    "runsSubmissionsPoll":true,"runsSubmissionsCancel":true,"runsSubmit":true,
    "memory":{"version":1,"read":true,"write":false,"scoped":true}}}}
```

Não há campo `version`, e não existe método alternativo:

```json
{"jsonrpc":"2.0","id":2,"error":{"code":-32601,"message":"Method not found"}}
```

`protocolVersion: 1` é a versão do **protocolo**, não do Maestro — e não muda entre
releases.

### Impacto

Um cliente do bridge não tem como saber qual Maestro está instalado. Sem isso, ou ele
pula a verificação, ou cai na etiqueta de protocolo e compara contra um semver.

Efeito concreto já observado no IAPro Nexus: ele mostra `vbridge-v1` no campo de versão
do Maestro e compara isso com a última versão publicada (1.2.1). Como `"vbridge-v1"`
nunca é igual a `"1.2.1"`, o aviso "Atualização disponível" fica permanentemente aceso —
inclusive com o 1.2.1 já instalado, que é exatamente a versão anunciada. Clicar em
"Atualizar Maestro" reinstala a mesma versão e o aviso continua.

Parte da correção cabe ao cliente — tratar "versão desconhecida" como desconhecida, em
vez de comparar — mas a origem é o bridge não informar o que só ele sabe.

### Correção sugerida

Incluir a versão no handshake:

```json
"serverInfo": {"name": "maestro-bridge", "version": "1.2.1"}
```

É retrocompatível: cliente antigo ignora o campo novo. Alternativamente, ou além disso,
expor um método `version.get`. Como `--version` já responde `1.2.1` corretamente, o dado
existe no processo; falta só atravessar o bridge.
