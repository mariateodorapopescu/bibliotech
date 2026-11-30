#!/usr/bin/env bash
# Backup MySQL al aplicatiei BiblioTech (containerul "db" din compose).
#   ./scripts/backup-db.sh [director=backups] [zile_retinere=14]
# Productie: ruleaza din folderul proiectului (unde e docker-compose.yml si .env).
# Dezvoltare: COMPOSE_FILE=docker-compose.dev.yml ./scripts/backup-db.sh
# Programare zilnica la 03:00 (crontab -e):
#   0 3 * * * cd /opt/bibliotech && ./scripts/backup-db.sh >> backups/backup.log 2>&1
# IMPORTANT: copiaza si in afara serverului (alt disc, alt server, stocare in cloud). Un backup pe acelasi disc nu salveaza de un disc pierdut.
set -euo pipefail
cd "$(dirname "$0")/.."

DIR="${1:-backups}"
KEEP_DAYS="${2:-14}"
mkdir -p "$DIR"
chmod 700 "$DIR"

STAMP="$(date +%Y%m%d-%H%M%S)"
FINAL="$DIR/bibliotech-$STAMP.sql.gz"
TMP="$FINAL.part"

echo "[$(date '+%F %T')] backup -> $FINAL"
# --single-transaction: dump consistent fara blocarea tabelelor (InnoDB); --hex-blob: fisierele din file_contents ajung intacte
docker compose exec -T db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot \
    --single-transaction --routines --triggers --events --hex-blob \
    --default-character-set=utf8mb4 bibliotech' | gzip -9 > "$TMP"

# verificari: arhiva valida si dump complet (mysqldump scrie "Dump completed" la final)
gzip -t "$TMP"
if ! gzip -dc "$TMP" | tail -n 5 | grep -q "Dump completed"; then
    echo "EROARE: dump incomplet, backup anulat" >&2
    rm -f "$TMP"
    exit 1
fi
mv "$TMP" "$FINAL"
chmod 600 "$FINAL"
echo "OK: $(du -h "$FINAL" | cut -f1)"

# retentie: sterge backup-urile mai vechi de KEEP_DAYS zile
find "$DIR" -name 'bibliotech-*.sql.gz' -type f -mtime +"$KEEP_DAYS" -print -delete | sed 's/^/sters (vechi): /'
