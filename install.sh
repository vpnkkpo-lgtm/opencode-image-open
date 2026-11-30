#!/usr/bin/env bash
# Instalador do opencode-image-open para Termux/Android.
# Uso:
#   curl -fsSL https://raw.githubusercontent.com/vpnkkpo-lgtm/opencode-image-open/main/install.sh | bash
#   curl -fsSL .../install.sh | bash -s -- --uninstall
set -euo pipefail

REPO="vpnkkpo-lgtm/opencode-image-open"
BRANCH="${BRANCH:-main}"
CONFIG_DIR="${OPENCODE_CONFIG_DIR:-${XDG_CONFIG_HOME:-$HOME/.config}/opencode}"
DEST="${DEST:-$CONFIG_DIR/plugins/image-open}"

case "${1:-}" in
  --uninstall)
    rm -rf "$DEST"
    echo "Removido: $DEST"
    echo "Reinicie o opencode para descarregar o plugin."
    exit 0
    ;;
  --help|-h)
    echo "Uso: install.sh [--uninstall]"
    echo "  (sem flags)  instala em \$XDG_CONFIG_HOME/opencode/plugins/image-open"
    echo "  --uninstall  remove a pasta do plugin"
    exit 0
    ;;
esac

for bin in curl tar; do
  if ! command -v "$bin" >/dev/null 2>&1; then
    echo "Falta o comando '$bin'. Rode: pkg install curl tar" >&2
    exit 1
  fi
done

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "Baixando $REPO ($BRANCH)..."
curl -fsSL "https://codeload.github.com/$REPO/tar.gz/refs/heads/$BRANCH" -o "$TMP/pkg.tgz"
tar -xzf "$TMP/pkg.tgz" -C "$TMP"

SRC="$(find "$TMP" -maxdepth 1 -type d -name 'opencode-image-open-*' | head -n 1)"
if [ -z "$SRC" ] || [ ! -f "$SRC/package.json" ] || [ ! -f "$SRC/src/tui.ts" ]; then
  echo "Pacote baixado nao parece valido; abortando." >&2
  exit 1
fi

mkdir -p "$DEST"
rm -rf "$DEST/src"
cp -R "$SRC/src" "$DEST/src"
cp "$SRC/package.json" "$DEST/package.json"
if [ -f "$SRC/README.md" ]; then
  cp "$SRC/README.md" "$DEST/README.md"
fi

if command -v termux-open >/dev/null 2>&1; then
  echo "termux-open: ok"
else
  echo
  echo "AVISO: 'termux-open' nao encontrado."
  echo "  Instale no Termux: pkg install termux-api"
  echo "  E instale o app Termux:API (F-Droid):"
  echo "  https://f-droid.org/packages/com.termux.api/"
fi

echo
echo "Plugin instalado em: $DEST"
echo "Abra/reinicie o opencode e use: /imagem   (ou /imagem-ultima)"
if command -v opencode >/dev/null 2>&1; then
  echo "Confira com: opencode plugin list"
fi
