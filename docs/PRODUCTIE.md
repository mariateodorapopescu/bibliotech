# BiblioTech – ghid de producție

Ce s-a făcut pentru ca aplicația să poată rula public, ce rămâne de făcut și cum se pornește.
Nimic din partea Java nu a fost compilat sau rulat de mine în mediul meu: prima pornire locală trebuie verificată.

## 1. Pornire (Docker)
1. `cp .env.example .env` și completează parolele (`ADMIN_PASSWORD` minim 12 caractere, `PUBLIC_URL` cu `https://`).
2. `docker compose up -d --build` → aplicația răspunde pe portul 80 (nginx: frontend + `/api` spre backend, același origin).
3. Pune TLS în fața ei (Caddy, Traefik, Cloudflare sau certificat pe nginx). Cookie-ul de sesiune este `Secure`, deci fără HTTPS autentificarea nu funcționează.
4. Verificare: `GET /actuator/health` → `{"status":"UP"}`.

Profilul `prod` oprește pornirea (`ProdGuard`) dacă: parola de admin lipsește sau are sub 12 caractere, cookie-ul nu e `Secure`, datele demo sunt active sau `CORS_ORIGIN` nu e `https://`.

## 2. Securitate
| Problemă | Rezolvare |
|---|---|
| Parole ghicite prin încercări repetate | blocare temporară după 5 parole greșite pe pereche utilizator+IP, 30 pe IP, 20 pe utilizator (15 min), răspuns 429; nginx limitează în plus `/api/auth/` |
| Coduri de 6 cifre ghicite | maximum 5 încercări pe cod, apoi codul se invalidează; comparație în timp constant; limită pe IP la endpoint-urile publice |
| Cookie fără `Secure` | `Secure` obligatoriu în profilul prod, HSTS 1 an, `HttpOnly`, `SameSite=Lax` |
| Secrete în cod | parolele vin din variabile de mediu; local stau în `config/application.properties` (nu se versionează) |
| Conturi de test cu parolă cunoscută | create doar cu `bibliotech.demo-data=true`; interzise în prod |
| Enumerarea conturilor la înregistrare | emailul existent primește un mesaj, răspunsul public e identic cu cel de succes (username-ul rămâne verificabil, e nevoie de el în formular) |
| Parole slabe | regulă pe server (`@StrongPassword`, minim 10 caractere cu literă mică/mare, cifră, simbol, fără parole uzuale) și indicator de putere în Angular care blochează butonul |
| Urmă de audit | login reușit/eșuat și blocări se scriu în jurnal (cu IP, fără parole, cu nume sanitizat) |
| Antete | HSTS, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, CSP strictă în nginx (fără CDN: Leaflet și pdf.js sunt servite local) |

Rămase conștient: limitatorul e în memoria unei instanțe; sesiunile la fel (vezi §4).

## 3. Scalare (ce s-a schimbat)
* **Recomandări:** partea globală (cine ce a citit, note medii) se calculează o dată la 2 minute (Caffeine) și nu la fiecare cerere. Datele fiecărui utilizator rămân proaspete.
* **Utilizatori în administrare:** listă paginată cu căutare (25 pe pagină, maxim 100).
* **Hibernate:** încărcare lenesă în loturi (`default_batch_fetch_size=50`), inserări în lot, `rewriteBatchedStatements`.
* **HTTP:** compresie, `Cache-Control`/ETag pe fișiere, fișiere statice cu cache lung în nginx.
* **Server:** pool de conexiuni configurabil (`DB_POOL`), fire Tomcat configurabile, oprire controlată (`server.shutdown=graceful`).
* **Frontend:** build de producție ~190 kB transferați la prima încărcare.
* **Test de încărcare:** `loadtest/k6-smoke.js` (rulează-l tu; nu am cifre măsurate).

## 4. Mai multe instanțe, magazie S3, lazy loading

### Sesiuni și limitator în Redis
* Sesiunile utilizatorilor (Spring Session) și contoarele limitatorului sunt în Redis, deci poți rula oricâte instanțe backend în spatele nginx; nu contează pe care ajunge cererea.
* Spring Session se activează doar cu profilul Maven `redis` (`mvn spring-boot:run -Predis`); fără el, local, sesiunile rămân în memorie și nu ai nevoie de Redis. Limitatorul se alege cu `bibliotech.rate-limit.store=memory|redis`.
* Dacă Redis cade, login-ul nu mai merge (sesiunile sunt acolo); limitatorul „se deschide” și scrie un avertisment.

### Fișiere în magazia S3 (SeaweedFS, MinIO, Amazon S3)

Notă: imaginile publice MinIO (Docker Hub, apoi quay.io) au fost retrase; aplicația folosește API-ul S3 standard, deci merge cu orice magazie compatibilă. În `docker-compose.yml` e SeaweedFS.
* `bibliotech.storage.type=db` (implicit, MySQL) sau `s3`. Metadatele rămân în MySQL; doar conținutul se mută.
* Cu `s3`, citirea cade pe MySQL dacă obiectul nu e încă în S3, deci poți comuta înainte de migrare. Migrarea: `STORAGE_MIGRATE=true` la o pornire (copiază, nu șterge nimic din MySQL).
* Ștergerea obiectului se face după commit. Obiectele rămase orfane (dacă un rând dispare prin cascadă SQL) nu se curăță automat.

### Lazy loading în Angular
Fiecare pagină e componentă independentă și un fișier JS separat, descărcat doar la prima vizită pe rută. Prima încărcare: ~152 kB transferați (era ~191 kB).

## 5. Cum testezi
**Sesiuni în Redis (local)**
1. `docker run -d --name bt-redis -p 6379:6379 redis:7-alpine`
2. `mvn spring-boot:run -Predis -Dspring-boot.run.arguments="--bibliotech.rate-limit.store=redis"`
3. Autentifică-te în aplicație, apoi `docker exec bt-redis redis-cli keys "*"` → vezi sesiunea (`bibliotech:session:...`).
4. Oprește și repornește backend-ul și dă refresh: rămâi autentificat (în memorie ai fi fost deconectat).

**Două instanțe**
1. Pornește a doua instanță pe alt port: același comandă cu `--server.port=8081`.
2. `curl -i -c jar.txt -H "Content-Type: application/json" -d '{"username":"ana","password":"Test1234!"}' http://localhost:8080/api/auth/login`
3. `curl -i -b jar.txt http://localhost:8081/api/auth/me` → 200 (sesiunea creată pe 8080 e recunoscută pe 8081). Cookie-ul trebuie să se numească `BIBLIOTECH_SESSION` (verifică în `jar.txt`).

**Limitatorul partajat**
`for i in 1 2 3 4 5 6; do curl -s -o /dev/null -w "%{http_code}\n" -H "Content-Type: application/json" -d '{"username":"ana","password":"gresit"}' http://localhost:808$((i%2))/api/auth/login; done`
→ cinci × 401, apoi 429, chiar dacă cererile alternează între cele două instanțe. `docker exec bt-redis redis-cli keys "bibliotech:rl:*"` arată contoarele.

**Magazie S3 (SeaweedFS)**
1. `docker run -d --name bt-s3 -p 8333:8333 -p 8888:8888 -v bt-s3-data:/data chrislusf/seaweedfs weed server -s3 -dir=/data -s3.port=8333`
2. Pornește backend-ul cu `STORAGE_TYPE=s3 S3_ENDPOINT=http://localhost:8333 S3_ACCESS_KEY=test S3_SECRET_KEY=test STORAGE_MIGRATE=true` (variabile de mediu; bucket-ul se creează singur).
3. Deschide http://localhost:8888/buckets/bibliotech/ (interfața de fișiere SeaweedFS) → bucket-ul conține obiecte cu numele UUID ale fișierelor. Încarcă o copertă nouă: apare un obiect nou, iar `SELECT COUNT(*) FROM file_contents;` nu crește.

**Tot sistemul (Docker)**: `docker compose up -d --build`, apoi `docker compose ps` (două instanțe backend). Oprește una (`docker stop <container>`) și aplicația continuă să răspundă.

## 6. Replici de bază de date (nefăcut)
O replică e o a doua instanță MySQL care copiază în timp real tot ce se scrie în prima. Scrierile merg la cea principală, citirile grele (statistici, recomandări, liste) se pot muta pe replică. Cere configurare MySQL (replicare) și, în aplicație, două conexiuni cu rutare după tranzacție (`readOnly`). Merită doar când citirile depășesc ce duce o singură bază; pentru BiblioTech, cache-ul și indexurile vin înaintea ei.

## 7. Ce NU scalează încă (spus direct)
1. **Baza de date e una singură** (fără replici și fără failover).
2. **Nimic nu e testat sub încărcare reală.**
3. Redis e o singură instanță în compose (fără Sentinel/Cluster).
4. Obiectele S3 orfane nu se curăță automat.
5. Rate limiting fail-open dacă Redis cade.

## 8. Înainte de predare
* Pune `bibliotech.demo-data=false` și `bibliotech.demo-bulk=false` (sau pornește cu profilul `prod`) dacă nu vrei date demo.
* **Nu trimite** folderul `config/`, fișierul `.env`, `target/` și `node_modules/`.
* Schimbă parola de Gmail expusă anterior (parolă de aplicație nouă) și parola de admin.
* Ia un backup și încearcă o restaurare de test (§9).

## 9. Baza de date: migrări, utilizator, backup
**Migrări (Flyway).** Schema nu mai e creată de un script rulat de mână, ci de migrări versionate în `src/main/resources/db/migration` (`V1__schema_initiala.sql`, apoi `V2__...`). La pornire, Flyway aplică doar ce lipsește și ține evidența în tabela `flyway_schema_history`.
* Bază nouă, goală: rulează `V1`, apoi restul.
* Bază veche, creată din `db/bibliotech_lite.sql` (are tabele, dar nu are istoric): este marcată ca fiind la versiunea 1 (`baseline-on-migrate`) și primește doar migrările următoare.
* Modificare de schemă: fișier nou (`V2__adauga_x.sql`), **niciodată** editarea unui fișier care a rulat deja (Flyway refuză, checksum diferit).
* `SchemaPatch` (patch-uri DDL la pornire) e dezactivat (`bibliotech.schema-patch=false`); `ProdGuard` nu pornește aplicația în prod dacă e activ. `db/bibliotech_lite.sql` rămâne ca referință pentru documentație.

**Utilizator cu drepturi minime.** Aplicația nu folosește `root`. Containerul MySQL creează un utilizator (`MYSQL_USER`) cu drepturi **doar pe schema `bibliotech`**, fără drepturi globale (fără `FILE`, `SUPER`, acces la alte baze). `root` rămâne doar pentru administrare (backup). `ProdGuard` oprește pornirea dacă `DB_USER` e gol sau `root` ori dacă `DB_PASSWORD` are sub 12 caractere sau e parola de dezvoltare. Baza nu e publicată în afara rețelei Docker.

**Backup.** `./scripts/backup-db.sh` face un dump consistent (`--single-transaction`), îl comprimă, îl verifică (arhivă validă + „Dump completed"), păstrează 14 zile și lasă fișierul cu drepturi `600` în `backups/` (ignorat de Git și de Docker).
* Programare zilnică: `0 3 * * * cd /opt/bibliotech && ./scripts/backup-db.sh >> backups/backup.log 2>&1`
* **Copiază-l și în afara serverului** (alt disc/server, stocare în cloud): un backup pe același disc nu ajută dacă discul se pierde.
* Fișierele (coperte, PDF-uri) sunt în volumul S3, nu în MySQL (`STORAGE_TYPE=s3`). Salvează-l separat: `docker run --rm -v <proiect>_s3_data:/data -v "$PWD/backups":/backup alpine tar czf /backup/s3-$(date +%F).tgz -C /data .` (numele exact al volumului: `docker volume ls`). Sesiunile din Redis nu se salvează (utilizatorii se reautentifică).

**Restaurare, cu test.** Un backup netestat nu e o garanție.
* `./scripts/restore-db.sh --test backups/<fisier>.sql.gz` încarcă dump-ul într-o bază temporară, afișează numărul de tabele și de rânduri (users, books, loans, reviews) lângă baza live și șterge baza temporară. Nu atinge datele reale. Rulează-l după primul backup și apoi periodic.
* `./scripts/restore-db.sh --apply backups/<fisier>.sql.gz` înlocuiește baza reală (cere să scrii `DA`). Oprește întâi backend-ul: `docker compose stop backend`, apoi `docker compose start backend`.

## 10. Dezvoltare locală (calculatorul tău)
Baza și Redis rulează în Docker, aplicația direct pe calculator, cu aceleași versiuni ca pe server:
1. Oprește serviciile locale care ocupă porturile: `brew services stop mysql` și `brew services stop redis` (dacă există). Dacă ai pornit manual `bt-redis`: `docker rm -f bt-redis`.
2. `docker compose -f docker-compose.dev.yml up -d` (MySQL pe `127.0.0.1:3307` (nu 3306, ca să nu se bată cu un MySQL local), Redis pe `127.0.0.1:6379`; utilizatorul `bibliotech` / `bibliotech-dev` se creează singur).
3. `./mvnw spring-boot:run -Predis` (valorile implicite din `application.properties` se potrivesc). La prima pornire, Flyway creează schema, apoi seeder-ele pun datele demo.
4. Bază curată: `docker compose -f docker-compose.dev.yml down -v`.

## 11. Mutarea pe un server personal (Linux, exemplu: Arch)

### 11.1 Pregătirea serverului (Arch Linux)
```
sudo pacman -Syu
sudo pacman -S --needed docker docker-compose git rsync smartmontools
sudo systemctl enable --now docker          # Docker pornește singur după repornirea serverului
sudo systemctl enable --now smartd          # supraveghează starea HDD-urilor
sudo timedatectl set-ntp true               # ora corectă contează pentru certificate și pentru reamintiri (08:00, 12:00, 16:00)
```
* Utilizatorul din grupul `docker` are practic drepturi de root; folosește un cont dedicat și autentificare SSH cu cheie.
* **Firewall**: Docker publică porturile direct prin `iptables`/`nftables` și ocolește regulile `ufw`. De aceea compose-ul publică **doar** 80 și 443 (serviciul `proxy`); baza, Redis, S3, backend-ul și nginx rămân în rețeaua Docker. SSH îl lași doar pe Tailscale, dacă îl folosești.
* Arch e „rolling release": `pacman -Syu` poate schimba versiunea Docker sau a kernelului. Fă actualizările într-un moment ales, după un backup, și repornește apoi stack-ul.

### 11.2 Discuri (HDD-uri)
Un HDD e suficient pentru BiblioTech, dar nu e un backup. Propunere: **datele active** (Docker) pe discul cel mare (4 TB), **backup-urile pe alt disc fizic** (cel de 1 TB) și o a doua copie pe al treilea disc sau în afara casei (alt server, stocare în cloud). Un backup pe același disc nu salvează de un disc defect.
* `docker info | grep "Docker Root Dir"` arată unde ține Docker datele (implicit `/var/lib/docker`). Dacă nu e pe discul dorit, mută-le cu `"data-root": "/mnt/date/docker"` în `/etc/docker/daemon.json`.
* Verifică starea discurilor: `sudo smartctl -H /dev/sdX` (și `smartd` te anunță).
* Pe HDD, MySQL citește lent de pe disc. Compose-ul pune `innodb-buffer-pool-size=1G`, deci datele des folosite stau în memorie (serverul are 16 GB).

### 11.3 Cum muți proiectul de pe Mac pe server
**Varianta A, cu Git (recomandată):** istoric, ușor de actualizat, secretele rămân pe mașini.
1. Pe Mac, în folderul proiectului: `git init && git add -A && git status`. Verifică lista: **nu** trebuie să apară `.env`, `config/`, `backups/`, `target/`, `node_modules/`.
2. `git commit -m "BiblioTech"`, creează un depozit **privat** (GitHub/GitLab) și `git remote add origin <adresa> && git push -u origin main`.
3. Pe server: `sudo mkdir -p /opt/bibliotech && sudo chown $USER /opt/bibliotech && git clone <adresa> /opt/bibliotech`.
4. Actualizare ulterioară: pe Mac `git push`, pe server `cd /opt/bibliotech && git pull && docker compose up -d --build`.

**Varianta B, fără Git, cu `rsync` prin SSH (sau Tailscale):**
```
rsync -avz --progress \
  --exclude '.env' --exclude 'config/' --exclude 'backups/' --exclude 'target/' \
  --exclude 'node_modules/' --exclude '.angular/' --exclude '.git/' --exclude '.idea/' --exclude '.DS_Store' \
  ./ utilizator@server:/opt/bibliotech/
```
Rulează-o din folderul proiectului, de pe Mac. Adresa serverului poate fi IP-ul din Tailscale (`100.x.y.z`) sau numele lui.

**Secretele nu se copiază de pe Mac.** Pe server le creezi separat:
```
cd /opt/bibliotech
cp .env.example .env && chmod 600 .env
nano .env        # parole lungi și unice; generează una cu:  openssl rand -base64 24
```
Parolele din `.env` de pe server sunt diferite de cele de pe Mac (`bibliotech-dev` și parola de admin locală). Parola Gmail de aplicație o pui doar în `.env`, nu în `config/`.

### 11.4 Rețea, domeniu, HTTPS
1. **Domeniu**: înregistrare DNS de tip A către IP-ul public al serverului. Dacă IP-ul se schimbă (acasă), folosește un serviciu de DNS dinamic.
2. **Router**: redirecționează porturile 80 și 443 spre server. Let's Encrypt are nevoie de ele ca să valideze domeniul. Dacă furnizorul de internet nu permite (CGNAT, fără IP public), folosește Cloudflare Tunnel (`cloudflared`): conexiunea pleacă de pe server spre Cloudflare, fără porturi deschise, iar TLS-ul se face la Cloudflare (în acest caz serviciul `proxy` nu mai e necesar).
3. În `.env`: `DOMAIN=...`, `ACME_EMAIL=...`, `PUBLIC_URL=https://<DOMAIN>`.
4. Test înainte de domeniu real: `DOMAIN=localhost` (Caddy folosește un certificat propriu, browserul va avertiza).

### 11.5 Pornire și verificare
```
cd /opt/bibliotech
docker compose up -d --build
docker compose ps                                  # toate serviciile "running"/"healthy"
docker compose logs -f proxy                       # vezi obținerea certificatului
curl -s https://<DOMAIN>/actuator/health            # {"status":"UP"}
```
La prima pornire Flyway creează schema, iar `ProdGuard` oprește backend-ul dacă ceva din `.env` e nesigur (parolă scurtă, `root`, demo activ, CORS fără `https://`). Mesajul din `docker compose logs backend` spune exact ce trebuie schimbat. Conturile (admin, cititori) le creezi din aplicație; în producție nu există conturi demo.

### 11.6 Backup programat (systemd)
```
sudo cp scripts/systemd/bibliotech-backup.* /etc/systemd/system/
sudo nano /etc/systemd/system/bibliotech-backup.service      # calea proiectului și discul de backup
sudo systemctl daemon-reload && sudo systemctl enable --now bibliotech-backup.timer
sudo systemctl start bibliotech-backup.service && journalctl -u bibliotech-backup -n 20
systemctl list-timers | grep bibliotech
```
Apoi încearcă o restaurare: `./scripts/restore-db.sh --test <fisier>` (§9). Volumul S3 (`s3_data`) se salvează separat, cu comanda din §9.

### 11.7 Actualizare
Înainte: `./scripts/backup-db.sh /mnt/backup/bibliotech`. Apoi `git pull && docker compose up -d --build`. Flyway aplică migrările noi; dacă ceva nu merge, restaurezi backup-ul și revii la versiunea anterioară (`git checkout <eticheta>`).
