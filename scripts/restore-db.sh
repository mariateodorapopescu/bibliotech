#!/usr/bin/env bash
# Restaurare MySQL din backup.
#   ./scripts/restore-db.sh --test  backups/bibliotech-AAAALLZZ-HHMMSS.sql.gz
#       incarca dump-ul intr-o baza TEMPORARA (bibliotech_restore_test), compara cu baza live si o sterge. Nu atinge datele reale.
#   ./scripts/restore-db.sh --apply backups/bibliotech-AAAALLZZ-HHMMSS.sql.gz
#       inlocuieste baza REALA "bibliotech" cu continutul backup-ului (cere confirmare). Opreste mai intai backend-ul:
#       docker compose stop backend
# Dezvoltare: COMPOSE_FILE=docker-compose.dev.yml ./scripts/restore-db.sh --test <fisier>
set -euo pipefail
cd "$(dirname "$0")/.."

MODE="${1:-}"
FILE="${2:-}"
if [[ ( "$MODE" != "--test" && "$MODE" != "--apply" ) || -z "$FILE" || ! -f "$FILE" ]]; then
    sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'
    exit 2
fi
gzip -t "$FILE"

# ruleaza o comanda mysql ca root in container; SQL-ul vine pe stdin
mysql_root() {
    docker compose exec -T db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot --default-character-set=utf8mb4 "$@"' sh "$@"
}
count() { # count <baza> <tabela>
    mysql_root -N -e "SELECT COUNT(*) FROM \`$1\`.\`$2\`" 2>/dev/null || echo "?"
}
summary() { # summary <baza>
    local tabele
    tabele=$(mysql_root -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$1' AND table_type='BASE TABLE'")
    printf '  %-26s tabele=%s users=%s books=%s loans=%s reviews=%s\n' "$1" "$tabele" \
        "$(count "$1" users)" "$(count "$1" books)" "$(count "$1" loans)" "$(count "$1" reviews)"
}

if [[ "$MODE" == "--test" ]]; then
    T=bibliotech_restore_test
    echo "Incarc $FILE in baza temporara $T ..."
    mysql_root -e "DROP DATABASE IF EXISTS $T; CREATE DATABASE $T CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci"
    gzip -dc "$FILE" | mysql_root "$T"
    echo "Comparatie (live vs restaurat):"
    summary bibliotech
    summary "$T"
    mysql_root -e "DROP DATABASE $T"
    echo "Test terminat, baza temporara a fost stearsa. Daca numerele sunt apropiate (backup-ul e mai vechi decat baza live), restaurarea functioneaza."
    exit 0
fi

echo "ATENTIE: baza REALA 'bibliotech' va fi inlocuita cu continutul din $FILE."
summary bibliotech
read -r -p "Scrie DA ca sa continui: " ANS
[[ "$ANS" == "DA" ]] || { echo "Anulat."; exit 1; }
gzip -dc "$FILE" | mysql_root bibliotech
echo "Restaurat:"
summary bibliotech
echo "Porneste din nou backend-ul: docker compose start backend"
