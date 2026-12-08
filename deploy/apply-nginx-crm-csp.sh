#!/usr/bin/env bash
# Безопасное включение Content Security Policy для всех HTML-маршрутов CRM
# (@crm_spa_auth: /login, /register, /forgot-password, /reset-password, /diagnostic;
#  @crm_spa: остальные маршруты CRM; @crm_spa_embed: /booking, /roadmap/public).
#
# Этап 1 (по умолчанию, Report-Only):
#   sudo bash /home/crm_admin/apply-nginx-crm-csp.sh
#
# Этап 2 (включение обязательной политики Enforce):
#   sudo CRM_CSP_MODE=enforce bash /home/crm_admin/apply-nginx-crm-csp.sh
#
# Локальная проверка без root:
#   NGINX_CONFIG=./default NGINX_PATCH_RENDER_TO=./default.patched CRM_CSP_MODE=report-only \
#     bash deploy/apply-nginx-crm-csp.sh

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PREPARE_PY="${PREPARE_SCRIPT:-$SCRIPT_DIR/prepare-nginx-agent-discovery.py}"
MODE="${CRM_CSP_MODE:-report-only}"
RENDER_TO="${NGINX_PATCH_RENDER_TO:-}"
SNIPPET="${AGENT_SNIPPET_PATH:-/etc/nginx/snippets/sellico-agent-discovery.conf}"

if [ "$MODE" != "report-only" ] && [ "$MODE" != "enforce" ]; then
  echo "Ошибка: CRM_CSP_MODE должен быть report-only или enforce (получено: $MODE)" >&2
  exit 1
fi

if [ ! -r "$PREPARE_PY" ]; then
  echo "Ошибка: не найден скрипт генерации: $PREPARE_PY" >&2
  exit 1
fi

if [ -z "$RENDER_TO" ] && [ "${EUID}" -ne 0 ]; then
  echo "Ошибка: запустите через sudo/root (или задайте NGINX_PATCH_RENDER_TO для dry-run)." >&2
  exit 1
fi

REQUESTED_CONFIG="${NGINX_CONFIG:-/etc/nginx/sites-enabled/default}"
if [ ! -e "$REQUESTED_CONFIG" ]; then
  echo "Ошибка: nginx-конфигурация не найдена: $REQUESTED_CONFIG" >&2
  exit 1
fi

CONFIG="$(readlink -f "$REQUESTED_CONFIG")"
WORK_FILE="$(mktemp)"
trap 'rm -f "$WORK_FILE"' EXIT

python3 "$PREPARE_PY" --snippet "$SNIPPET" --crm-csp-mode "$MODE" "$CONFIG" "$WORK_FILE"

if [ -n "$RENDER_TO" ]; then
  install -m 0644 "$WORK_FILE" "$RENDER_TO"
  echo "Проверочная конфигурация (mode=$MODE): $RENDER_TO"
  exit 0
fi

TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_DIR="${NGINX_BACKUP_DIR:-/etc/nginx/seo-backups}"
BACKUP="${BACKUP_DIR}/$(basename "$CONFIG").before-crm-csp-${MODE}-${TIMESTAMP}"
mkdir -p "$BACKUP_DIR"
cp -a "$CONFIG" "$BACKUP"

rollback() {
  echo "$1 — возвращаю исходную конфигурацию из $BACKUP." >&2
  cp -a "$BACKUP" "$CONFIG"
  nginx -t && systemctl reload nginx || true
  exit 1
}

install -m 0644 -o root -g root "$WORK_FILE" "$CONFIG"
nginx -t || rollback "nginx -t завершился с ошибкой"
systemctl reload nginx || rollback "systemctl reload nginx завершился с ошибкой"

echo "CRM CSP применён (mode=$MODE). Бэкап: $BACKUP"
echo "Проверка:"
echo "  for p in /login /register /diagnostic /forgot-password /crm/ /feed; do"
echo "    echo \"=== \$p ===\"; curl -sI \"https://sellico.ru\$p\" | grep -iE '^HTTP|content-security-policy|x-frame-options'"
echo "  done"
