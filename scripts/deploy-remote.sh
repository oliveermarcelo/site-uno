#!/usr/bin/env bash
# Executado NO SERVIDOR Hostinger pelo workflow do GitHub Actions.
# Cria uma release nova em hbuilds/versions/, aponta o symlink `current`
# para ela e pede restart ao Passenger. Uploads ficam fora das versions.
set -euo pipefail

export PATH=/opt/alt/alt-nodejs22/root/bin:$PATH

BASE="${REMOTE_BASE:?REMOTE_BASE nao definido}"
VERSIONS="$BASE/versions"
CURRENT="$BASE/current"
PREV_FILE="$BASE/.previous"

restart_passenger() {
  mkdir -p "$CURRENT/nodejs/tmp"
  touch "$CURRENT/nodejs/tmp/restart.txt"
}

# ---------- rollback ----------
if [ "${1:-}" = "--rollback" ]; then
  if [ ! -f "$PREV_FILE" ]; then
    echo "sem release anterior registrada — nada a fazer"
    exit 0
  fi
  PREV="$(cat "$PREV_FILE")"
  if [ ! -d "$PREV" ]; then
    echo "release anterior nao existe mais: $PREV"
    exit 1
  fi
  ln -sfn "$PREV" "$CURRENT"
  restart_passenger
  echo "rollback concluido → $PREV"
  exit 0
fi

# ---------- deploy ----------
SHARED="${REMOTE_SHARED:?REMOTE_SHARED nao definido}"
REL="$VERSIONS/${RELEASE_ID:?RELEASE_ID nao definido}"
APP="$REL/nodejs"

echo "→ preparando $REL"
mkdir -p "$APP" "$SHARED/uploads"
tar -xzf /tmp/release.tar.gz -C "$APP"
rm -f /tmp/release.tar.gz

# uploads persistentes: arquivos versionados no git entram sem sobrescrever
# o que o admin ja enviou em producao
if [ -d "$APP/uploads" ] && [ ! -L "$APP/uploads" ]; then
  cp -rn "$APP/uploads/." "$SHARED/uploads/" 2>/dev/null || true
  rm -rf "$APP/uploads"
fi
ln -sfn "$SHARED/uploads" "$APP/uploads"

echo "→ instalando dependencias de producao"
cd "$APP"
npm ci --omit=dev --no-audit --no-fund

mkdir -p "$APP/tmp"

# guarda a release atual como ponto de rollback antes de trocar
if [ -L "$CURRENT" ]; then
  readlink -f "$CURRENT" > "$PREV_FILE"
fi

echo "→ ativando release"
ln -sfn "$REL" "$CURRENT"
restart_passenger
echo "release ativa: $REL"

# ---------- limpeza: mantem as 3 mais recentes, nunca a atual nem a anterior ----------
NOVA="$(basename "$REL")"
ANTERIOR=""
if [ -f "$PREV_FILE" ]; then
  ANTERIOR="$(basename "$(cat "$PREV_FILE")")"
fi

for v in $(ls -1t "$VERSIONS" 2>/dev/null | tail -n +4); do
  if [ "$v" = "$NOVA" ] || [ "$v" = "$ANTERIOR" ]; then
    continue
  fi
  echo "→ removendo release antiga: $v"
  rm -rf "${VERSIONS:?}/$v"
done

echo "deploy concluido"
