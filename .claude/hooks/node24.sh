#!/bin/bash
# Gives Claude Code sessions Node 24, which the context-mode plugin needs (24.15 or newer).
# Runs once per fresh cloud container (about 5 seconds), then does nothing. Free: Node comes from npm.
# Does not touch CI, the server or the app build settings.
if ! node -e 'process.exit(+process.versions.node.split(".")[0]>=24?0:1)' 2>/dev/null; then
  npm i --prefix "$HOME/.local/node24" --no-audit --no-fund node@24 >/dev/null 2>&1 || exit 0
  mkdir -p "$HOME/.local/bin"
  ln -sf "$HOME/.local/node24/node_modules/.bin/node" "$HOME/.local/bin/node"
fi
exit 0
