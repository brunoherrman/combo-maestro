### Versão ou commit

1.2.1 (observado primeiro em 1.1.1; o mecanismo é o mesmo)

### Ambiente

Windows 11 Pro 26200, Node v24.13.0, npm 11.14.1, instalação global via npm

### Passos para reproduzir

1. `npm install -g @iapro/orquestrador-maestro-cli@<versão>`
2. `orquestrador-maestro update`
3. `orquestrador-maestro --version`

### Resultado esperado

Depois de um `update` bem-sucedido, a CLI continua executável.

### Resultado observado

A CLI some do PATH:

```
$ orquestrador-maestro --version
bash: orquestrador-maestro: command not found
```

O pacote fica listado sem versão:

```
$ npm ls -g --depth=0
+-- @iapro/orquestrador-maestro-cli@
```

E o diretório global do npm fica com os shims presos em nome temporário, sem que os
definitivos sejam recriados:

```
.orquestrador-maestro-DLIuM83t
.orquestrador-maestro.cmd-NYLb59HG
.orquestrador-maestro.ps1-sGcUXi5q
```

**Causa.** `runCliUpdate` em `bin/orquestrador-maestro.js` executa

```
npm install -g <self>@latest --force --prefer-online
```

de dentro do processo que está rodando **através do shim desse mesmo pacote**. No Windows
o `.cmd` em execução está travado pelo sistema de arquivos: o npm renomeia os shims antigos
para `.<nome>-<rand>` (staging) e não consegue gravar os novos. O rename final nunca
acontece e o pacote fica sem binário.

**Contorno.** A flag já existe no código — `runCliUpdate` retorna `null` quando
`ORQUESTRADOR_MAESTRO_SKIP_CLI_UPDATE` vale `"1"`:

```
ORQUESTRADOR_MAESTRO_SKIP_CLI_UPDATE=1 orquestrador-maestro update
```

Ela não aparece em `--help` nem na documentação de migração. Valeria documentá-la.

**Reparo depois de cair nisso:**

```
# apagar as sobras em %APPDATA%\npm
rm .orquestrador-maestro-*  .orquestrador-maestro.cmd-*  .orquestrador-maestro.ps1-*
npm install -g @iapro/orquestrador-maestro-cli@<versão>
```

Sugestões:

- No Windows, rodar o passo de npm num processo desacoplado (`detached` + `unref`) que só
  execute depois do processo atual sair; ou
- chamar o npm via `node <caminho-do-cli>` em vez do shim; ou
- deixar o `update` **não** auto-instalar por padrão, exigindo opt-in — é o que a própria
  `docs/migration-v1.md` já documenta na sequência
  `npm install -g ... && orquestrador-maestro update`; ou
- detectar `win32` e avisar em vez de tentar.
