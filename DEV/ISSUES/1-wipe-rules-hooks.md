### Versão ou commit

1.2.1 (npm, global)

### Ambiente

Windows 11 Pro 26200, Node v24.13.0, npm 11.14.1, Claude Code

### Passos para reproduzir

1. `npm install -g @iapro/orquestrador-maestro-cli@1.2.1`
2. Acrescentar ao final de `~/.orquestrador/rules.md` uma seção própria, sem marcador nenhum:

   ```
   ## Nota minha

   Linha de teste adicionada a mao.
   ```

3. Rodar `orquestrador-maestro update --skip-desktop-plugin`
4. Conferir `rules.md`: o texto costuma continuar lá
5. Rodar **o mesmo comando de novo**, sem alterar nada entre as duas execuções
6. Conferir `rules.md` outra vez

### Resultado esperado

O conteúdo acrescentado pelo usuário é preservado entre atualizações — ou, se não puder
ser preservado, o `update` avisa. O 1.1.0 anunciou staging transacional e
`MANAGED_FILES.json` justamente para preservar customização dentro de arquivo gerenciado.

### Resultado observado

O conteúdo desaparece e o arquivo volta ao tamanho do template. Sem mensagem de erro,
sem entrada no relatório, sem aviso.

E é **intermitente**: uma execução preserva, a seguinte apaga. Três execuções seguidas,
sem alterar nada entre elas:

```
rodada 1:  202 -> 202 linhas   preservou   "preserved managed customizations: 2"
rodada 2:  202 ->  99 linhas   APAGOU      "preserved managed customizations: 0"
rodada 3:   99 ->  99 linhas   (nada restava a perder)
```

O contador `preserved managed customizations: N` não acompanha o que de fato sobrevive —
apareceu `2` numa execução em que conteúdo foi perdido.

Impacto: quem edita `rules.md` ou `hooks.md` perde a edição em algum `update` futuro, sem
saber qual. Como a execução anterior costuma preservar, fica a impressão de que a
customização é suportada — até não ser.

Hipótese: a marca de "customizado" é honrada uma vez mas não regravada, então na execução
seguinte o arquivo volta a ser tratado como limpo e é sobrescrito pelo template.

Sugestões:

- Persistir o estado de "customizado" junto com o conteúdo preservado, para que a
  preservação sobreviva à execução seguinte.
- Alinhar `preserved managed customizations: N` ao que realmente sobreviveu, ou remover o
  contador: hoje ele afirma uma garantia que o arquivo não confirma.
- Na dúvida, não regravar: avisar e deixar o arquivo como está.

Observado com `--skip-desktop-plugin` e `ORQUESTRADOR_MAESTRO_SKIP_CLI_UPDATE=1`; nenhum
dos dois tem relação com a regravação do arquivo.
