#!/usr/bin/env bash
# Roda NO SERVIDOR Hostinger, via cron. Puxa a branch `deploy` (publicada pelo
# GitHub Actions), monta uma release nova, troca o symlink `current` e reinicia
# o Passenger. Uploads ficam em shared/, fora das releases.
#
# Instalar em: ~/domains/unoerp.com.br/ops/deploy-pull.sh
# Cron:        */5 * * * * /bin/bash ~/domains/unoerp.com.br/ops/deploy-pull.sh
set -euo pipefail
export PATH=/opt/alt/alt-nodejs22/root/bin:$PATH

DOMAIN_DIR="/home/u160691198/domains/unoerp.com.br"
BASE="$DOMAIN_DIR/hbuilds"
OPS="$DOMAIN_DIR/ops"
SHARED="$DOMAIN_DIR/shared"
SRC="$OPS/deploy-src"
REPO="git@github.com:oliveermarcelo/site-uno.git"
BRANCH="deploy"
STATE="$OPS/deployed_sha"
LOG="$OPS/deploy.log"
SITE="https://unoerp.com.br"

mkdir -p "$OPS" "$SHARED/uploads" "$BASE/versions"

log() { echo "[$(date -u +%FT%TZ)] $*" >> "$LOG"; }

# O Passenger/LiteSpeed resolve o caminho real no spawn, entao trocar o symlink
# `current` nao e percebido e o restart.txt sozinho nao recarrega o app. Mata os
# processos deste app (e so deste) — o LiteSpeed sobe de novo na requisicao
# seguinte, em menos de um segundo.
reiniciar_app() {
  mkdir -p "$BASE/current/nodejs/tmp"
  touch "$BASE/current/nodejs/tmp/restart.txt"
  pkill -f "lsnode:$BASE/current/nodejs" 2>/dev/null || true
  sleep 2
}

# uma execucao por vez
exec 9>"$OPS/.lock"
if command -v flock >/dev/null 2>&1; then
  flock -n 9 || exit 0
fi

if [ ! -d "$SRC/.git" ]; then
  log "clonando $REPO ($BRANCH)"
  git clone -q --branch "$BRANCH" --single-branch --depth 1 "$REPO" "$SRC"
fi

cd "$SRC"
git fetch -q --force --depth 1 origin "$BRANCH"
NEW="$(git rev-parse "origin/$BRANCH")"

# o script se atualiza a partir do commit remoto (troca atomica + re-exec unico).
# le de origin/$BRANCH e nao da arvore de trabalho, que este script nunca atualiza.
if [ "${DEPLOY_PULL_REEXEC:-}" != "1" ]; then
  if git show "origin/$BRANCH:scripts/deploy-pull.sh" > "$0.novo" 2>/dev/null \
     && [ -s "$0.novo" ] && ! cmp -s "$0.novo" "$0"; then
    log "atualizando o proprio deploy-pull.sh"
    chmod +x "$0.novo"
    mv -f "$0.novo" "$0"
    DEPLOY_PULL_REEXEC=1 exec bash "$0" "$@"
  fi
  rm -f "$0.novo"
fi

OLD="$(cat "$STATE" 2>/dev/null || true)"

if [ "$NEW" = "${OLD:-}" ]; then
  exit 0
fi

log "novo build: ${NEW:0:7}"

REL="$BASE/versions/pull-$(date -u +%Y%m%d-%H%M%S)-${NEW:0:7}"
APP="$REL/nodejs"
mkdir -p "$APP"
git archive "origin/$BRANCH" | tar -x -C "$APP"

# uploads persistentes: o que veio do repo entra sem sobrescrever producao
if [ -d "$APP/uploads" ] && [ ! -L "$APP/uploads" ]; then
  cp -rn "$APP/uploads/." "$SHARED/uploads/" 2>/dev/null || true
  rm -rf "$APP/uploads"
fi
ln -sfn "$SHARED/uploads" "$APP/uploads"

log "instalando dependencias de producao"
if ! ( cd "$APP" && npm ci --omit=dev --no-audit --no-fund ) >>"$LOG" 2>&1; then
  log "ERRO: npm ci falhou — release descartada, nada foi trocado"
  rm -rf "$REL"
  exit 1
fi

mkdir -p "$APP/tmp"

PREV=""
if [ -L "$BASE/current" ]; then
  PREV="$(readlink -f "$BASE/current")"
fi

ln -sfn "$REL" "$BASE/current"
reiniciar_app
log "release ativa: $REL"

# ---------- health check ----------
OK=0
for i in $(seq 1 15); do
  sleep 4
  CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 15 "$SITE/" || echo 000)"
  if [ "$CODE" = "200" ]; then
    log "health OK na tentativa $i"
    OK=1
    break
  fi
  log "health $i → HTTP $CODE"
done

if [ "$OK" != "1" ]; then
  if [ -n "$PREV" ] && [ -d "$PREV" ]; then
    log "FALHOU — rollback para $PREV"
    ln -sfn "$PREV" "$BASE/current"
    reiniciar_app
  else
    log "FALHOU e nao ha release anterior para rollback"
  fi
  exit 1
fi

echo "$NEW" > "$STATE"
log "deploy concluido: ${NEW:0:7}"

# ---------- limpeza: mantem as 3 mais recentes, nunca a atual nem a anterior ----------
ATUAL="$(basename "$REL")"
ANTERIOR=""
if [ -n "$PREV" ]; then
  ANTERIOR="$(basename "$PREV")"
fi

for v in $(ls -1t "$BASE/versions" 2>/dev/null | tail -n +4); do
  if [ "$v" = "$ATUAL" ] || [ "$v" = "$ANTERIOR" ]; then
    continue
  fi
  log "removendo release antiga: $v"
  rm -rf "${BASE:?}/versions/${v:?}"
done
