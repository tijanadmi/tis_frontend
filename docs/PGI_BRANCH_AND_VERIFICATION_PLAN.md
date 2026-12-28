# PGI — plan izdvajanja, PDF zaštite i verifikacije

Stanje 25.12.2026. Plan za odobrenje. Nema Git mutacija ni Oracle izvršavanja.

## 1. Raspodela commitova

Frontend (prefiks A = apps/pogonski-izvestaj/src, P = apps/pogonski-izvestaj/public).

| Commit / grana | Fajlovi |
|---|---|
| F1 main — docs(pgi): approve monthly preparation user guide | P/monthly-preparation-guide/guide.pdf, P/monthly-preparation-guide/index.html, docs/MONTHLY_PREPARATION_USER_GUIDE_DRAFT.md, tools/monthly-preparation-guide/generate.mjs |
| F2 main — fix(pgi): display history event type names | A/features/monthlyPreparation/MonthlyPreparationHistory.jsx; tools/preparation-interceptor/monthlyPreparationNavigation.mjs (samo postojeći scenario 91.8.C: učitaj pune vrednosti i proveri naziv/fallback); tools/preparation-interceptor/monthlyPreparationUI.browser.test.mjs (samo dva history mock hunk-a) |
| F3 main — docs(pgi): record business verification | docs/MONTHLY_PREPARATION_EDITING_PLAN.md, docs/MONTHLY_PREPARATION_FRONTEND_TEST_GUIDE.md, docs/MONTHLY_PREPARATION_HISTORY_PLAN.md, docs/PROJECT_HANDOVER.md (samo potvrđene provere, istorija, fixture, vodič, otvoreni rizici i plan; komisijske implementacione detalje izdvojiti), ovaj plan |
| F4 feature/pgi-monthly-report-commission — feat(pgi): develop commission report selection | A/features/dashboard/DashboardOperation.jsx, MMItem.jsx, useT1ForMonth.js, useT2ForMonth.js, useT3ForMonth.js, useT4ForMonth.js (svih šest u dashboard); A/features/monthT1/useListMonthT1.js, useListMonthT1_1.js; A/features/monthT2/useListMonthT2.js, useListMonthT21.js; A/features/monthT3/useListMonthT3.js, useListMonthT31.js; A/features/monthT4/useListMonthT4.js, useListMonthT41.js (svaki par u navedenom direktorijumu); A/services/apiMM.js, monthlyReportCommission.js, monthlyReportCommission.test.js; tools/preparation-interceptor/monthlyPreparationNavigation.mjs (novi scenario Monthly report commission selection), tools/preparation-interceptor/monthlyPreparationUI.browser.test.mjs (reportRequests mock), komisijski delovi dokumentacije iz F3 |
| F5 main — docs(pgi): plan preparation summary | docs/MONTHLY_PREPARATION_SUMMARY_PLAN.md (samo plan; može ostati odvojen ako nije odobren za main) |
| Isključeno | docs/MONTHLY_PREPARATION_USER_GUIDE.md (untracked, SHA-256 4F3F461C5450B67C09620B982C66242037C13685B344E5CA1A025CC22A6DDAC8) |

Backend.

| Commit / grana | Fajlovi |
|---|---|
| B1 main — fix(pgi): resolve history event type labels | models/preparation_history.go, repository/oraclerepo/piMMPreparationHistory.go, repository/oraclerepo/piMMPreparationHistory_test.go |
| B2 main — fix(test): preserve retained preparation fixture keys | docs/oracle/monthly-preparation-save/README.md, docs/oracle/monthly-preparation-save/fixture.sql, internal/testsupport/preparationsave/fixture.go, internal/testsupport/preparationsave/fixture_test.go |
| B3 main — docs(pgi): record business verification | docs/MONTHLY_REPORT_PROGRESS.md (potvrđeni rezultati, istorija, fixture, rizici; izdvojiti komisijski pasus i jasno označiti kombinovane lokalne rezultate) |
| B4 main — docs(oracle): prepare read-only production inventory | docs/oracle/monthly-preparation-production/README.md, inventory.sql, readonly-test-pgi.sql, readonly-test-ted.sql, readonly-prod-pgi.sql, readonly-prod-ted.sql; komisijske napomene kao otvorene potrebe za metapodacima |
| B5 feature/pgi-monthly-report-commission — feat(pgi): develop commission report filtering | cmd/api/piMi_handlers.go, models/models.go, models/report_models.go, pdf/PiMMReport.go, repository/oraclerepo/failure.go, repository/oraclerepo/piMMreport.go, repository/oraclerepo/t4mm.go, pdf/monthlyReportCommission_test.go, repository/oraclerepo/monthlyReportCommission_test.go, komisijski deo docs/MONTHLY_REPORT_PROGRESS.md |

F3/B3 istorijska evidencija kombinovanog testiranja ostaje sa jasnom oznakom da nije nezavisna regresija main-a. F2 i B1 se prenose zajedno. PDF autentifikacija je posebna buduća grana fix/pgi-pdf-authorization iz stabilnog main-a, bez parcijalnog komisijskog izveštaja. Nema novih funkcionalnih PDF izmena u sadašnjem diff-u izvan B5.

## 2. Bezbedno razdvajanje nakon odobrenja

1. U oba repozitorijuma proveriti git status -sb, git rev-parse HEAD origin/main, git diff --name-only, git ls-files --others --exclude-standard, git diff --cached --name-only. Početni HEAD mora biti f1d87bf (frontend) i 6088a9f (backend) ili usaglašena novija verzija. Staged mora biti prazan. Proveriti SHA originalnog uputstva.
2. Napraviti lokalni snapshot na wip/pgi-20261225 u oba repozitorijuma (git switch -c wip/pgi-20261225). Eksplicitno git add -- <tačne putanje iz tabele>; bez originalnog uputstva, .env, app.env, go.mod/go.sum, logova, dumpova, ključeva ili lokalnih konfiguracija. Pregledati git diff --cached --name-status, --stat, kompletan diff i --check, uključujući binarne dokumente i demonstracione ilustracije. Tek nakon potvrde napraviti lokalni snapshot commit. Snapshot se ne šalje na remote. Ako ima novog nepoznatog fajla, ostaviti van staging-a.
3. Git switch main (snapshot čuva sve odobrene izmene). Za svaki čisti skup preuzeti git restore --source=wip/pgi-20261225 -- <eksplicitne putanje>. Za mešovite fajlove primeniti pojedinačne hunks (git restore -p --source=wip/pgi-20261225 -- <putanja>) ili urediti ciljanu kopiju uz poređenje snapshot-a. Mešoviti dokumenti moraju biti logički usklađeni sa stvarnim sadržajem main-a. Svaki commit pregledati pre izvršavanja. Originalno untracked uputstvo ostaje u radnom stablu, proveriti hash ponovo.
4. Iz novog main-a napraviti feature/pgi-monthly-report-commission u oba repozitorijuma. Iz snapshot-a preneti samo F4/B5 putanje i komisijske hunks. Pregledati git diff main...HEAD i porediti sa snapshot-om, posebno oba browser test fajla i dokumentaciju. Zadržati WIP granu dok oba izdvajanja nisu potvrđena. Ne objavljivati nezavršeni izveštaj na main. Nema force, reset --hard, git clean, stash -u ili masovnog staging-a.
5. Vratiti se na main i izvršiti nezavisnu regresiju oba repozitorijuma. Proveriti da nema komisijske kontrole, parametara, query ključeva i PDF korekcija iz feature grane. Postojeće rute i podrazumevani izveštaji moraju raditi. WIP i feature ostaju sačuvani do posebnog odobrenja publikovanja.

## 3. PDF autentifikacija — posebna korekcija

server.go registruje /reports/pi-mm/pdf izvan authRoutes. preparationAccessLogger i preparationRecovery su globalni, CORS dozvoljava credentials i odobrene origin vrednosti. Nijedan od njih ne verifikuje JWT. middleware.go koristi util.GetAccessToken koji čita isključivo access_token cookie i verifikuje Access tip. user_handlers.go izdaje HttpOnly, SameSite=Lax, Path=/ cookie, sa konfigurabilnim Domain i Secure. CORS ne štiti direktnu navigaciju. Handler pi_mm_report_pdf.go trenutno vezuje query, poziva repository i generator i vraća sirove errorResponse greške. PGI apiReports.js koristi window.open. DDN ima kopiju openPiMmPdfReport, ali pronađeni pozivalac DayCard koristi openSmenaPdfReport; MonthT1Table ima import, MMItem stvarni poziv. Ostale PDF rute zadržati.

Predlog backend: premestiti samo PGI PDF rutu u autentifikovanu grupu, primeniti no-store pre autentifikacije (uključujući greške), proveriti aktivnog centralnog korisnika i usaglašeno pravo čitanja PGI izveštaja. Postojeće mesečne list rute imaju JWT, bez prepare resolver-a. Potrebna odluka da li PDF zahteva PGI rolu i/ili poslovni PGI_KOR profil i kako se usklađuje sa pravima pregleda postojećih listi. Ne koristiti TEH/TIP_IZV_M kriterijume pripreme kao podrazumevano pravilo za štampanje. Strogo validirati postojeći period, tipd i komisija (postojeći ugovor), kontrolisane 400/401/403/503/500 poruke bez sirovih Oracle grešaka. Ne menjati DDN, Šeme, globalni auth ili CORS. Fajlovi cmd/api/server.go, cmd/api/pi_mm_report_pdf.go, novi ciljani test; po potrebi postojeći authorization helper bez promene drugih ruta.

Predlog frontend: samo PGI services/apiReports.js i pozivaoci po potrebi. Otvoriti praznu karticu sinhrono pri korisničkom kliku, prikazati čekanje, zatim apiFetch GET sa credentials i postojećim koordinisanim refresh-om posle 401 (jedno ponavljanje bezbednog GET-a). Proveriti status i application/pdf, pročitati Blob, sprečiti prikaz zakasnelog rezultata nakon odjave/promene identiteta, odvojiti opener, osloboditi object URL kada više nije potreban; obraditi blokirani popup i prekinuto učitavanje. Bez JWT u URL-u, bez izmena zajedničkog apiFetch. Direktni URL sa važećim cookie-jem i pravom dobija PDF; bez cookie-ja, sa nevažećim ili isteklim tokenom 401, bez automatske obnove na direktnoj navigaciji. Aktivan korisnik bez ugovorenog prava 403.

Testovi: bez cookie-ja / nevažeći / refresh token umesto access / istekao access / validan access i pravo / aktivan bez prava / deaktiviran korisnik, neuspešna validacija i nula repository poziva, nedostupna baza, no-store na uspehu i greškama, PDF magic i headeri, CORS preflight, regresija drugih PDF ruta. Browser: normalan klik i nova kartica, jedan refresh i ponovljeni GET, neuspešan refresh, logout/switch tokom čekanja, blokiran popup, kontrolisane greške, svetla/tamna tema. Direktno otvaranje testirati i u privatnom prozoru. Proxy: proveriti HTTPS, Domain/Secure/SameSite, no-store bez CDN/proxy cache-a, 401/403 i logovanje bez poverljivog sadržaja. Statičko demonstraciono HTML/PDF uputstvo je zasebna javna putanja (lokalno 200 bez prijave); nema poverljivih podataka.

## 4. Poslovna verifikacija

Preuzimanje tek posle odobrenih push operacija. U svakom repozitorijumu prvo status i git diff; ako postoje lokalne izmene, ne prepisivati ih. Git fetch origin, git log --oneline HEAD..origin/main, git merge --ff-only origin/main samo kada nema konflikta, proveriti SHA. Ako lokalne izmene smetaju, koristiti odvojeni worktree ili eksplicitno sačuvane lokalne patch-eve, uz odvojene odobrene konfiguracije. Ne koristiti nasilne Git operacije.

```powershell
Set-Location D:\go_workspace\ddn_rdc
git status -sb
git fetch origin
git log --oneline HEAD..origin/main
# posle provere lokalnih izmena:
git merge --ff-only origin/main
if ($LASTEXITCODE -ne 0) { throw 'Backend update failed' }
git rev-parse HEAD origin/main
Get-ChildItem Env:TIS_ORACLE_TEST* | ForEach-Object { Set-Item -Path "Env:$($_.Name)" -Value '0' }
$env:TIS_ORACLE_TEST = '0'
go test ./util ./pdf -count=1
if ($LASTEXITCODE -ne 0) { throw 'Targeted regression failed' }
go test ./... -count=1
if ($LASTEXITCODE -ne 0) { throw 'Go regression failed' }
go build ./...
if ($LASTEXITCODE -ne 0) { throw 'Go build failed' }
go vet ./...
if ($LASTEXITCODE -ne 0) { throw 'Go vet failed' }
git diff --check
if ($LASTEXITCODE -ne 0) { throw 'Backend diff check failed' }

Set-Location D:\react_workspace\tis_frontend
git status -sb
git fetch origin
git log --oneline HEAD..origin/main
# posle provere lokalnih izmena:
git merge --ff-only origin/main
if ($LASTEXITCODE -ne 0) { throw 'Frontend update failed' }
git rev-parse HEAD origin/main
$nodeTests = @(rg --files -g '*.test.js' -g '!node_modules' -g '!**/dist/**')
node --test @nodeTests
if ($LASTEXITCODE -ne 0) { throw 'Node regression failed' }
$env:PGI_TEST_BROWSER = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
if (!(Test-Path -LiteralPath $env:PGI_TEST_BROWSER)) { throw 'Set installed Chromium path' }
Remove-Item Env:PGI_SCENARIO -ErrorAction SilentlyContinue
$browserTests = @(Get-ChildItem tools/preparation-interceptor/*.test.mjs | ForEach-Object FullName)
node --test @browserTests
if ($LASTEXITCODE -ne 0) { throw 'Browser regression failed' }
npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed' }
git diff --check
if ($LASTEXITCODE -ne 0) { throw 'Frontend diff check failed' }
```

Proveriti 5/5 buildova i prijavljeni broj testova. Prethodni mešoviti ciklus 81 Node/62 Chromium PASS; očekivano main bez komisijskog scenarija 80/61, potvrditi stvarnim izvršavanjem. Go util i pdf BLOCKED WAC na kućnom računaru; ne zaobilaziti. Ponoviti na poslu. ESLint konfiguracija ostaje ranije evidentirana tehnička stavka. Nema Oracle opt-in testova.

Nakon potvrde identiteta EMSDB19CTEST/TED i lokalne konfiguracije, u tri odvojena PowerShell prozora:

```powershell
Set-Location D:\go_workspace\ddn_rdc
$env:HTTP_SERVER_ADDRESS='127.0.0.1:8081'
$env:FRONTEND_DOMAIN='localhost'
$env:SECURE_COOKIE='false'
$env:ALLOWED_ORIGINS='http://localhost:5100,http://localhost:5102'
go run .
```
```powershell
Set-Location D:\react_workspace\tis_frontend
$env:VITE_BACKEND_URL='http://localhost:8081'
npm.cmd run dev:portal
```
```powershell
Set-Location D:\react_workspace\tis_frontend
$env:VITE_BACKEND_URL='http://localhost:8081'
npm.cmd run dev:pogonski
```

1. P1 read-only inventar TEST PGI/TED, zatim odvojeno PROD PGI/TED nakon nezavisne potvrde identiteta. Bez DDL/DML. Koristiti četiri readonly-*.sql skupa i pripadajuće sekcije postojećeg inventory.sql (posebno constraints, indexes, LOB, quotas, NLS, DBA kapacitet). TOAD: pokrenuti prvi SELECT, ručno potvrditi svih šest vrednosti, preostale SELECT pojedinačno; nedostupan objekat/pravo zabeležiti. PROD vrednosti nisu poznate; ne smatrati server različit od TEST automatski produkcijom. Za velike COUNT upite na produkciji posebno odobrenje opterećenja. Izvesti punu DDL CLOB definiciju vlasničkih objekata, nedostupne zavisnosti proslediti odgovarajućem vlasniku/DBA. Potvrditi SLANJE_POGIZV source i stvarnu semantiku PI_DD.ID_PI_PI pre bilo kakvog povezivanja. Bez generisanja veza.
2. P1 main nezavisna regresija iznad, provera portala i PGI read-only T1–T4, postojeći mesečni izveštaj i istorija događaja/stavke. Naziv vrste uz sirovi ID/fallback, sve komisije, NULL/razmak/CLOB, bez mutacije. Uputstvo 1.0, svih 15 stranica, bez gubitka selekcije.
3. P1 zadržani fixture 2099-07 / 20261221122515: očekivano 6 grupa, 7 stavki, 19 item history, 9 group history, 0 lock redova prema poslednjoj poslovnoj proveri. Koristiti postojeće G/I/H/L upite i RECOVER samo uz postojeći runbook i zaštitu, sačuvati stvarne fizičke ID-jeve i sve UUID/autorske trojke. Ne koristiti audit-cleanup.sql ranijih manifesta. Ne pokretati mutirajuću integraciju, acquire, save ili cleanup nad zadržanim fixture-om. Kasnije CHECK_PURGE sa tačnim identitetima i svim UUID, pa odvojeno odobren CLEANUP i POSTCHECK.
4. P1 PDF fix grana nakon implementacije: proveriti sve statusne i browser scenarije iz odeljka 3, uključujući čekanje isteka access tokena (u međuvremenu read-only regresija u drugoj kartici), direktni URL bez prijave, obnovu i cache. Bez upisa u Oracle.
5. P2 komisijska feature grana tek po kompletiranju SQL izvora i agregata: zaseban build/regresija, 0–8 izbor, T1–T4, originalno/efektivno trajanje i vrsta, PDF i ekran, poslednji dan, isti grupni ključ. Uporediti read-only SQL sa ekranom i PDF. Nepotpuna funkcija ostaje izvan main-a.
6. P3 tema, prikaz PDF, guide, Šeme F5 i portal logout. Bez menjanja zadržanog fixture-a. Svaki rezultat evidentirati PASS/FAIL/BLOCKED/NOT RUN, verziju oba HEAD-a, očekivano i stvarno; neuspeh P1 zaustavlja zavisne provere.

Procena aktivnog rada 60–90 min za inventar i nezavisnu main regresiju, 30–45 min za buduću PDF proveru; build, testovi i čekanje isteka access tokena dodatno zavise od računara i konfiguracije. Komisijska verifikacija se procenjuje nakon dostavljanja definicija.
## Lokalno izdvajanje i PDF korekcija (25.12.2026.)

WIP grana je lokalna. feature/pgi-monthly-report-commission je zasnovana na izdvojenom main-u; poređenje njenog stabla sa WIP stablom je identično. Main nema komisijske izvršne izmene. Originalni nacrt ostaje untracked; fixture se ne koristi za mutirajuće provere.

Nezavisna main regresija: frontend Node 80/80, Chromium/interceptor 61/61, produkcijski build 5/5 PASS. Backend cmd/api, internal/testsupport/preparationsave, models i token PASS; repository/oraclerepo i util BLOCKED Windows Application Control. Go build i vet PASS. Prvi pokušaj sa sandbox ograničenim pristupom Go cache-u nije uspeo; ponovljen je standardni postupak sa odobrenim pristupom cache-u, bez promene Application Control politike. Oracle opt-in isključen.

PDF pravo je usaglašeno sa aktuelnim server-side ugovorom mesečnih listi: postojeći Access JWT middleware. Nema dodatnog PGI profila pripreme, komisijskog ograničenja ili lock-a. Trenutne list rute ne proveravaju aktivnost centralnog naloga po svakom zahtevu niti posebno PGI_KOR; eventualno zajedničko pooštravanje čitanja je zasebna poslovna odluka. PDF handler validira ulaze, koristi generičke greške i no-store pre auth middleware-a na kanonskoj ruti. Druge PDF rute i CORS su nepromenjeni. Frontend otvara karticu uz klik, koristi apiFetch GET i postojeći refresh, proverava očekivani centralni identitet pre i posle PDF odgovora i prikazuje samo PDF Blob; odjava blokira prikaz. Provere pre/posle nisu serversko vezivanje identiteta protiv ABA promene cookie-ja. PDF grana je početna implementacija, praktični browser test direktnog URL-a, popup-a, isteka/obnove i promene identiteta ostaje za poslovnu verifikaciju. Na produkcijskom proxy-ju proveriti da nema keširanja ni curenja poslovnog sadržaja. Statičko demonstraciono uputstvo ostaje zaseban resurs.

Koordinisano objavljivanje: odvojeno od komisijske feature grane, prvo verifikovati oba PDF fix commita kao par na EMSDB19CTEST, uskladiti backend i frontend izdanja u istom prozoru objavljivanja (frontend GET transport može raditi i sa starim serverom, ali zaštita postoji tek po objavljivanju servera). Potvrditi direktni anonimni URL 401, autorizovani PDF 200/no-store, istek i obnovu cookie-ja i ostale PDF rute. Ne objavljivati samo frontend kao završenu bezbednosnu korekciju. Push nije odobren.
PDF fix lokalno: 85/85 Node PASS (pet novih testova: isti identitet, početna i naknadna promena identiteta, greška/vrsta odgovora, odjava). PGI build PASS. Backend TestPiMMReportPDFProtection i TestPiMMReportPDFSuccess kompajlirani, izvršavanje BLOCKED Windows Application Control; build/vet PASS. Na poslovnom računaru uz TIS_ORACLE_TEST=0 i sve ostale opt-in vrednosti 0 izvršiti go test ./cmd/api -run '^TestPiMMReportPDF(Protection|Success)$' -count=1 i kompletnu regresiju iz plana. Browser PDF scenariji i stvarna proxy verifikacija ostaju NOT RUN. Nema Oracle operacija.
### Potvrđena prava čitanja i vezivanje identiteta (naknadna odluka)

Pre korekcije, četiri liste (/mesecni, /mesecnip, /mesecnit4, /mesecnit4p) imale su samo authMiddleware, koji verifikuje Access cookie/JWT. React ProtectedRoute proverava PGI, ali direktan API poziv nije imao serversku PGI proveru. Ove četiri rute obuhvataju dashboard, detalje, filtere, brojanje i zbirne grafikone; PDF je peti endpoint. Sada sve koriste istu izdvojenu Gin grupu, no-store pre JWT provere i authorizeUser(ctx, "PGI") za aktuelnu centralnu rolu i aktivnost naloga. Nema zahteva za PGI_KOR, TEH, TIP_IZV_M, komisijsko članstvo, lock ili pravo upisa. Svih osam komisija i postojeći izbor 0 imaju ista prava čitanja. Ova korekcija menja prethodno opisani JWT-only ugovor. Dnevne, druge PDF i pripremne rute ostaju nepromenjene.

E.3.3.B vezuje trojku centralni korisnik/poslovni profil/komisija, što bi neopravdano ograničilo čitanje izveštaja. Primena istog principa na samo centralni ID: novi X-PGI-Report-Identity header klijent šalje iz potvrđenog identiteta, server ga poredi sa centralnim korisnikom verifikovanog Access JWT-a i odbija razliku, duplikat ili praznu vrednost sa 409 report_identity_mismatch pre poslovnog repository poziva. Uspešan odgovor na vezani zahtev vraća potvrđeni isti header. CORS dozvoljava taj header i izlaže ga odgovoru, bez promene origin liste. Direktan PDF URL bez tog headera i dalje radi za trenutno autorizovanog PGI korisnika. Klijentski ID ne daje pravo i ne bira komisiju. Browser PDF fetch zahteva potvrđeni header, pa odbija stari server bez ugovora, čak i kada vrati PDF 200. Refresh/replay bezbednog GET zadržava očekivani ID; ABA promena između prethodne i naknadne provere odbija se na serveru ako PDF zahtev koristi drugog korisnika. Dodatne provere pre/posle uključuju PGI rolu i stanje odjave. Već otvoren ili preuzet dokument ne može se opozvati iz browsera ili lokalnog diska. Direktni URL koristi aktuelni cookie, a ne identitet iz neke ranije kartice.

Pripremljeni testovi: TestPGIMonthlyReportAuthorization (5 ruta × 8 slučajeva: anonimni, opozvana PGI rola sa starim JWT-om, neaktivan, baza nedostupna, ABA, dupli/prazni binding, dopušten PGI bez profila), TestPGIMonthlyReportReadAndCORS (4 uspešne liste i preflight), TestPiMMReportPDFProtection (10 slučajeva), TestPiMMReportPDFSuccess (0–8, bez uslova pripreme), frontend dodatni slučajevi 409, nepostojeći/pogrešan response header i opozvana rola. Praktično proveriti 401/403/409 i 200/no-store u obe teme, PDF svih komisija nakon kompletiranja komisijske feature grane, promenu kolačića tokom fetch/refresh, direktan legitimni URL, nevažeće cookie-je, refresh samo jednom, CORS/OPTIONS, povratak sa portala, popup, logout, reverse proxy i ostale PDF rute. Koristiti zasebne testne naloge, bez izmene Oracle mapiranja. Ako nema odgovarajućeg postojećeg naloga bez PGI, scenario ostaje NOT RUN. Stara feature grana ostaje izdvojena i mora pre objavljivanja preuzeti odobrenu bezbednosnu korekciju; ne spajati sa main sada. PDF frontend koji zahteva response binding objaviti koordinisano sa backendom (backend prvi ili isti prozor). Stvarna Oracle/proxy provera NOT RUN.
Verifikacija 26.12.2026: frontend Node 88/88 PASS, PGI production build PASS. Backend Go build/vet PASS; novi HTTP testovi kompajlirani, izvršavanje BLOCKED (Windows Application Control). Kompletna Go regresija: internal/testsupport/preparationsave, models i token PASS; cmd/api, repository/oraclerepo i util BLOCKED. Ponoviti na poslovnom računaru uz sve Oracle opt-in vrednosti 0, uključujući `go test ./cmd/api -run '^(TestPiMMReportPDF|TestPGIMonthlyReport)' -count=1`. Git diff --check PASS. Oracle i praktična PDF verifikacija NOT RUN. Bez spajanja grana ili produkcionog objavljivanja; WIP ostaje lokalni.

## Lokalni merge PDF autorizacije — 28.12.2026.

Korisnik je na poslovnom računaru potvrdio praktični pristup mesečnom PGI PDF-u i poslovno pravilo da prijavljeni PGI korisnik sme direktnim URL-om otvoriti izveštaj u drugoj kartici istog browsera. Odobren je lokalni merge backend fix grane f61221dec6bd37e59b7370c9b0829404a58295cf i frontend fix grane 868b4e03b8cdece8d824de60689017bb8afc1e56 u main. Direktan pristup koristi važeći Access JWT i aktuelnu centralnu PGI rolu. PGI aplikativni PDF transport nastavlja vezivanje identiteta, a server proverava svako prosleđeno zaglavlje; odsustvo zaglavlja dopušteno je pri direktnom pristupu. Izabrana komisija nije ograničena komisijskim profilom korisnika. Nema zahteva za pravo izmene ili lock.

PDF Šema — NOT RUN u praktičnoj proveri zbog nedostupne mrežne lokacije. Statičko poređenje main i fix grana potvrđuje identičnu registraciju GET /getshemepdf/:id, handler getShemaPDF u cmd/api/shema_handlers.go i frontend href u apps/sheme/src/features/jsdsSheme/ShemaList.jsx. Praktična provera korisnika bez PGI role i produkcionog reverse proxy-ja (uključujući no-store i direktan pristup) ostaje otvorena. Ne pripisivati tim scenarijima PASS iz izolovanih testova. Ostali raniji nalazi i pretprodukcijska ograničenja ostaju evidentirani.

Završeno uputstvo 1.0 i zatvaranje faza 91.7/91.8 iz kasnijih main commitova sačuvani su. Grana feature/pgi-monthly-report-commission ostaje nezavisna. Oracle podaci, fixture i razvojne grane nisu menjani. Lokalni merge čeka odobrenje push-a.

Regresija spojenog main-a bez Oracle opt-in-a: Node 88/88 PASS, Chromium/interceptor 61/61 PASS, produkcijski build svih pet aplikacija 5/5 PASS (poznata Vite upozorenja o veličini paketa). Go paketi internal/testsupport/preparationsave, models i token PASS; cmd/api, repository/oraclerepo i util kompajlirani, izvršavanje BLOCKED Windows Application Control. Go build i vet PASS. Git diff --check PASS uz LF/CRLF upozorenja. Nije menjana bezbednosna politika. Nezavisno poređenje potvrdilo je da je izvršni kod PDF korekcije identičan fix grani, a komisijske izmene odsutne. PDF uputstvo u public i build kopiji ima isti SHA-256 74B2732A1762C160EF25E811B51D2AE7E9C11E6933DD9873A244B1B1C8EA9732. Regresiju blokiranih Go paketa ponoviti na poslovnom računaru uz TIS_ORACLE_TEST=0 i ostale opt-in vrednosti 0. Nema push-a pre odobrenja.

## Završna regresija na poslovnom računaru — 28.12.2026.

Na main verzijama backend `a87894c96cb7ef7d963ec50da4a39cf8b99f14e7` i frontend `1eafb0478492614bb3a03f1e49a9cbdede714565` korisnik je potvrdio završnu regresiju: Go testovi svih paketa, uključujući prethodno blokirane WAC pakete cmd/api, repository/oraclerepo i util, go build, go vet i git diff --check — PASS. TIS_ORACLE_TEST=0. Frontend Node 88/88, interceptor 8/8, browser 53/53 (ukupno 61/61 Chromium/interceptor), production build 5/5 — PASS. Ovo su dostavljeni rezultati poslovnog računara; prethodni lokalni BLOCKED nalazi ostaju istorijska evidencija.

PGI PDF Šema praktično ostaje NOT RUN zbog nedostupne mrežne lokacije; ruta, handler i frontend URL statički su potvrđeni kao nepromenjeni. Praktična provera naloga bez PGI role i produkcionog reverse proxy-ja ostaje otvorena, kao i ostali dokumentovani pretprodukcijski rizici. Faze 91.7 i 91.8 zadržavaju status završene. Komisijski izveštaj je i dalje zaseban razvojni obuhvat. Zadržani fixture nije predmet ove regresije niti čišćenja.
