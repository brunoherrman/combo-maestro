### Versão ou commit

1.1.1 e 1.2.1

### Ambiente

Windows 11 Pro 26200, Node v24.13.0, npm 11.14.1

### Passos para reproduzir

1. Criar um symlink de diretório dentro de uma raiz nativa de skills — situação comum
   quando outro produto instala a skill por link:
   `~/.claude/skills/minha-skill -> <qualquer diretório fora da árvore>`
2. Rodar `orquestrador-maestro install` (ou `update`) → a skill é quarentenada
3. Rodar `orquestrador-maestro install` de novo

### Resultado esperado

A quarentena de uma skill nativa não deveria impedir execuções seguintes. Se um reparse
point atrapalha, o erro deveria dizer o que remover.

### Resultado observado

A partir da segunda execução, `install`/`update` aborta com status 1, indefinidamente:

```
Refusing to replace a directory containing a reparse point:
~\.orquestrador\skill-library\disabled-native\claude\20261128-133119\browser-automation
No ~\AppData\Roaming\npm\node_modules\@iapro\orquestrador-maestro-cli\scripts\install.ps1:260
+         throw "Refusing to replace a directory containing a reparse p ...
```

**Causa.** Dois comportamentos corretos isoladamente formam um loop:

1. O sync de skills **quarentena** uma skill nativa fora de `allowDirectories`
   (`SKILL_INSTALL_POLICY.json`), movendo-a para
   `skill-library/disabled-native/<cliente>/<stamp>/`.
2. `install.ps1:260` **recusa**, por segurança, substituir um diretório que contenha
   reparse point — correto, senão apagaria através do link.

Quando a skill quarentenada **é** um symlink, a quarentena passa a conter um reparse
point, e a execução seguinte bate na recusa. Pior: cada execução cria uma quarentena nova
com stamp novo, então o estado nunca se resolve sozinho.

**Contorno.** Mover a pasta de quarentena para fora de `~/.orquestrador` — mover, não
apagar, o que preserva o symlink sem segui-lo e não toca no alvo:

```
mv ~/.orquestrador/skill-library/disabled-native/claude/<stamp> ~/algum-lugar-fora/
```

Depois disso o `update` roda limpo. Volta a acontecer se um symlink reaparecer numa raiz
nativa de skills.

Sugestões:

- Ao quarentenar, não mover o reparse point: resolver o link e copiar o conteúdo, ou
  registrar o link num manifesto e removê-lo em vez de movê-lo.
- Ao encontrar reparse point dentro da **própria** área de quarentena (que é artefato do
  núcleo, não do usuário), remover apenas o link — nunca seguir — em vez de abortar.
- No mínimo: mensagem acionável, dizendo qual link remover e que a quarentena é
  descartável. Hoje não há como o usuário saber que basta mover aquela pasta.
