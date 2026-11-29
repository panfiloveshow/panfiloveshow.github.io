#!/bin/bash
# Sellico landing — production deploy.
# Pattern matches /Users/panfiloveshow/Documents/front 2/frontend/deploy-prod-dist.sh
#   1. Local pnpm build
#   2. Backup remote dist to archive
#   3. rsync local dist over remote target
#
# Override env vars to retarget (subdomain not finalised yet):
#   DEPLOY_REMOTE         user@host (default crm_admin@sellico.ru)
#   DEPLOY_DIST_PATH      remote dist target (default /var/www/html/landing/dist)
#   DEPLOY_BACKUP_DIR     remote backup directory (default /home/crm_admin/archive)
#   DEPLOY_SSH_OPTS       extra ssh options
#   DEPLOY_BUILD_CMD      build command (default 'pnpm build')
#   DEPLOY_SUBMIT_INDEXNOW отправлять sitemap в IndexNow после деплоя (default 1)
# Optional sshpass: export SSHPASS=... and install sshpass.
#
# ВАЖНО: сайт содержит вложенные страницы (/wildberries/, /calculators/unit-economics/,
# /glossary/drr/ и т.д.). Серверу нужен try_files $uri $uri/ — иначе они вернут 404
# при живых файлах. Готовый блок: deploy/nginx-sellico.conf

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

REMOTE="${DEPLOY_REMOTE:-crm_admin@sellico.ru}"
REMOTE_DIST_PATH="${DEPLOY_DIST_PATH:-/var/www/html/landing/dist}"
REMOTE_BACKUP_DIR="${DEPLOY_BACKUP_DIR:-/home/crm_admin/archive}"
SSH_OPTS="${DEPLOY_SSH_OPTS:--o StrictHostKeyChecking=accept-new}"
BUILD_CMD="${DEPLOY_BUILD_CMD:-pnpm build}"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
read -r -a SSH_OPTS_ARR <<< "$SSH_OPTS"
read -r -a BUILD_ARGS <<< "$BUILD_CMD"

if ! command -v ssh >/dev/null 2>&1; then
  echo "ssh не найден"
  exit 1
fi
if ! command -v rsync >/dev/null 2>&1; then
  echo "rsync не найден"
  exit 1
fi

cd "$ROOT_DIR"

echo "==> Building landing"
"${BUILD_ARGS[@]}"

if [ ! -d "$ROOT_DIR/dist" ]; then
  echo "Папка dist не найдена после сборки"
  exit 1
fi

SSH_BASE=(ssh)
RSYNC_BASE=(rsync)

if command -v sshpass >/dev/null 2>&1 && [ -n "${SSHPASS:-}" ]; then
  SSH_BASE=(sshpass -e ssh)
  RSYNC_BASE=(sshpass -e rsync)
fi

# На внешних дисках права могут быть принудительно ограничены до 700, поэтому
# готовим копию на локальной файловой системе до отправки на сервер.
STAGED_DIST="$(mktemp -d "${TMPDIR:-/tmp}/sellico-landing-deploy.XXXXXX")"
trap 'rm -rf "$STAGED_DIST"' EXIT
echo "==> Preparing readable static files"
rsync -a "$ROOT_DIR/dist/" "$STAGED_DIST/"
find "$STAGED_DIST" -type d -exec chmod 755 {} +
find "$STAGED_DIST" -type f -exec chmod 644 {} +

echo "==> Backing up remote dist to $REMOTE_BACKUP_DIR/landing-dist-$TIMESTAMP"
"${SSH_BASE[@]}" "${SSH_OPTS_ARR[@]}" "$REMOTE" \
  "mkdir -p '$REMOTE_BACKUP_DIR' && if [ -d '$REMOTE_DIST_PATH' ]; then cp -a '$REMOTE_DIST_PATH' '$REMOTE_BACKUP_DIR/landing-dist-$TIMESTAMP'; fi"

# Снимок sitemap до выкладки: по нему IndexNow получит только новые и изменившиеся URL.
# Не скачался — файл пустой, и отправятся все URL, как раньше.
PREV_SITEMAP="$(mktemp)"
trap 'rm -f "$PREV_SITEMAP"; rm -rf "$STAGED_DIST"' EXIT
curl -fsS --max-time 15 https://sellico.ru/sitemap.xml -o "$PREV_SITEMAP" || : > "$PREV_SITEMAP"

echo "==> Deploying dist to $REMOTE:$REMOTE_DIST_PATH"
# Сохраняем только ACME challenges certbot. Остальные .well-known ресурсы
# (API/AI-каталоги и навыки) входят в релиз и должны обновляться вместе с HTML.
"${RSYNC_BASE[@]}" -az --delete --exclude='/.well-known/acme-challenge/' -e "ssh $SSH_OPTS" "$STAGED_DIST/" "$REMOTE:$REMOTE_DIST_PATH/"

if [ "${DEPLOY_SUBMIT_INDEXNOW:-1}" = "1" ]; then
  echo "==> Submitting changed sitemap URLs to IndexNow"
  if ! INDEXNOW_PREV_SITEMAP="$PREV_SITEMAP" node "$ROOT_DIR/scripts/submit-indexnow.mjs"; then
    echo "IndexNow submission failed; deployment itself completed successfully" >&2
  fi
fi

echo "==> Deployment completed"
