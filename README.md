# opencode-image-open

Plugin **TUI** do [OpenCode](https://opencode.ai) para Android/Termux: lista as imagens que o agente leu nesta sessão e abre a escolhida no Android com `termux-open` (ou com um `am start` de fallback).

## O que faz

- Ícone discreto no rodapé com a contagem de imagens lidas na sessão.
- Clique no ícone (ou `/imagem`) abre um seletor com todas as imagens.
- `/imagem-ultima` abre direto a imagem mais recente.
- Funciona com imagens lidas pela tool `read` e com qualquer tool que devolva `image/*`.

## Requisitos

1. Termux com OpenCode v2 instalado.
2. Termux:API:
   ```sh
   pkg install termux-api
   ```
   E o app **Termux:API** instalado no Android (F-Droid):
   <https://f-droid.org/packages/com.termux.api/>
3. `termux-open` disponível no `PATH` (vem com o pacote `termux-api`).
4. Para o método oficial: `git` e `curl` (`pkg install git curl`). O script só precisa de `curl` e `tar`.

## Instalar no outro celular (método oficial)

```sh
npm_config_allow_git=all opencode plugin add github:vpnkkpo-lgtm/opencode-image-open#main
```

Esse comando instala o pacote e já registra o plugin no `cli.json` do OpenCode.
O `npm_config_allow_git=all` evita o bloqueio de Git do npm 12 (`EALLOWGIT`).
Se preferir liberar de vez: `npm config set allow-git all`.

Depois reinicie o OpenCode e confira:

```sh
opencode plugin list
```

## Instalar sem npm/Git (script)

```sh
curl -fsSL https://raw.githubusercontent.com/vpnkkpo-lgtm/opencode-image-open/main/install.sh | bash
```

O script copia o plugin para `~/.config/opencode/plugins/image-open`, que o OpenCode descobre sozinho — não precisa editar `cli.json`. Ele também avisa se falta o `termux-open`.

Para remover:

```sh
curl -fsSL https://raw.githubusercontent.com/vpnkkpo-lgtm/opencode-image-open/main/install.sh | bash -s -- --uninstall
```

## Usar

No OpenCode:

- `/imagem` — escolhe entre as imagens lidas nesta sessão.
- `/imagem-ultima` — abre a última imagem.
- Clique no ícone de imagem no rodapé do prompt.

## Atualizar

Com Git e `#main`, o OpenCode verifica atualizações sozinho. Para forçar:

```sh
opencode plugin update github:vpnkkpo-lgtm/opencode-image-open#main
```

Com o script, basta rodar o instalador de novo.

## Desinstalar

```sh
opencode plugin remove github:vpnkkpo-lgtm/opencode-image-open#main
```

Ou, se instalou pelo script:

```sh
rm -rf ~/.config/opencode/plugins/image-open
```

## Estrutura

```
src/tui.ts   parte TUI: comandos, slot no rodapé, seletor e termux-open
```

O pacote é TUI-only e vai para o `cli.json` (`"plugins": [...]`), então continua ativo mesmo conectado a um servidor remoto.

## Licença

MIT.
