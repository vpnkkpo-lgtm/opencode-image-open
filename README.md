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
   E o app **Termux:API** instalado no Android (F-Droid).
3. `termux-open` disponível no `PATH` (vem com o pacote `termux-api`).

## Instalar no outro celular (método oficial)

```sh
opencode plugin add github:vpnkkpo-lgtm/opencode-image-open#main
```

Se o npm reclamar de Git bloqueado (npm 12, `EALLOWGIT`), libere para esse comando:

```sh
npm config set allow-git all
opencode plugin add github:vpnkkpo-lgtm/opencode-image-open#main
```

Depois reinicie o OpenCode e confira:

```sh
opencode plugin list
```

## Instalar sem npm/Git (script)

```sh
curl -fsSL https://raw.githubusercontent.com/vpnkkpo-lgtm/opencode-image-open/main/install.sh | bash
```

O script copia o plugin para `~/.config/opencode/plugins/image-open`, que o OpenCode descobre sozinho. Ele também avisa se falta o `termux-open`.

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
src/index.ts   parte "server" (stub, exige o pacote @opencode/plugin)
src/tui.ts     parte TUI: comandos, slot no rodapé, seletor e termux-open
```

## Licença

MIT.
