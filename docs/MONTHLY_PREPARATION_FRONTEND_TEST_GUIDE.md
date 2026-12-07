# 91.7.B–E.1 — Verifikacija React editovanja na poslovnom računaru

Radni direktorijumi su `D:\go_workspace\ddn_rdc` i `D:\react_workspace\tis_frontend`. Sve upisne provere koriste odobreni EMSDB19CTEST, namenski julski fixture i testne naloge. Razvojnu verifikaciju voditi po redosledu ispod. Zabeležiti efektivne SHA vrednosti, prolaz/pad i potvrđene ID_OPERACIJE. Ne beležiti Oracle DSN, cookie-je, JWT ili lock tokene.

## 1. Preuzimanje izmena uz očuvanje lokalnog rada

Najpre proveriti status oba postojeća repozitorijuma. `fetch` ne menja radne fajlove. Ako je checkout čist, grana je main i nema lokalnih commitova koji je odvajaju od origin/main, primeniti samo fast-forward. Ako postoje lokalne izmene, drugi branch ili lokalni commitovi, postojeći checkout ostaviti na miru i otvoriti poseban worktree sa preuzetog origin/main. Poseban worktree koristi odobrenu konfiguraciju i sopstvene postojeće zavisnosti. Ako nedostaju, zaustaviti se i usaglasiti pripremu sa vlasnikom računara pre pokretanja.

```powershell
$backend = 'D:\go_workspace\ddn_rdc'
$frontend = 'D:\react_workspace\tis_frontend'

foreach ($repo in @($backend, $frontend)) {
    git -C $repo status --short --branch
    git -C $repo fetch origin
    if ($LASTEXITCODE -ne 0) { throw "Fetch nije uspeo za $repo" }
    git -C $repo log --oneline --left-right HEAD...origin/main
}
```

Za čiste checkout-e na main grani:

```powershell
foreach ($repo in @($backend, $frontend)) {
    git -C $repo merge --ff-only origin/main
    if ($LASTEXITCODE -ne 0) { throw "Fast-forward nije moguć za $repo" }
    git -C $repo rev-parse HEAD
    git -C $repo status --short --branch
}
```

Za checkout koji mora ostati netaknut, primeniti samo odgovarajuću komandu i dalje koristiti novu putanju:

```powershell
git -C $backend worktree add --detach 'D:\go_workspace\ddn_rdc-91-7-verification' origin/main
git -C $frontend worktree add --detach 'D:\react_workspace\tis_frontend-91-7-verification' origin/main
```

**Očekivano** — izabrani checkout-i sadrže novu korekciju SAVE transporta, a prethodne lokalne izmene su i dalje dostupne. **Stop** — neuspešan fetch, neočekivani SHA ili neusaglašena konfiguracija testnog checkout-a.

## 2. Node testovi i PGI build bez Oracle-a

```powershell
Set-Location $frontend
$feature = 'apps/pogonski-izvestaj/src/features/monthlyPreparation'
$services = 'apps/pogonski-izvestaj/src/services'

node --test "$feature/preparationDraft.test.js" `
  "$feature/preparationEditSession.test.js" `
  "$services/preparationMutationTransport.test.js"
if ($LASTEXITCODE -ne 0) { throw 'Node testovi nisu prošli.' }

npm.cmd run build --workspace @tis/pogonski-izvestaj
if ($LASTEXITCODE -ne 0) { throw 'PGI build nije prošao.' }

git diff --check
if ($LASTEXITCODE -ne 0) { throw 'Frontend diff check nije prošao.' }
```

**Očekivano** — prolaze pravila, draft, lease, SAVE i transport. Regresija pokriva 408, abort i nečitljivo telo, poznato odbijanje sa kompletnim kodom i jedan poziv transporta. **Stop** — neuspešan test ili build. Sačuvati izlaz pre funkcionalne provere.

## 3. Backend regresija bez Oracle integracije

```powershell
Set-Location $backend
$env:TIS_ORACLE_TEST = '0'
$env:TIS_ORACLE_TEST_LOCK = '0'
$env:TIS_ORACLE_TEST_PREP_SAVE = '0'

go test ./... -count=1
if ($LASTEXITCODE -ne 0) { throw 'Go test nije prošao.' }
go build ./...
if ($LASTEXITCODE -ne 0) { throw 'Go build nije prošao.' }
go vet ./...
if ($LASTEXITCODE -ne 0) { throw 'Go vet nije prošao.' }
git diff --check
if ($LASTEXITCODE -ne 0) { throw 'Backend diff check nije prošao.' }
```

**Očekivano** — unit testovi, build, vet i diff check prolaze, Oracle testovi su preskočeni. **Stop** — neuspeh bilo koje provere. Ranije završene mutirajuće integracione suite ne pokretati nad novim browser fixture-om.

## 4. Lokalno pokretanje

Proveriti postojeći odobreni Go `app.env` za EMSDB19CTEST pod TED i LDAP testnu konfiguraciju. Ako se koristi drugi worktree, prvo postaviti zasebnu odobrenu konfiguraciju u tom direktorijumu. U tri PowerShell prozora koristiti iste hostove za cookie i origin.

```powershell
# Backend
Set-Location 'D:\go_workspace\ddn_rdc'
$env:TIS_ORACLE_TEST = '0'
$env:HTTP_SERVER_ADDRESS = '127.0.0.1:8081'
$env:FRONTEND_DOMAIN = 'localhost'
$env:SECURE_COOKIE = 'false'
$env:ALLOWED_ORIGINS = 'http://localhost:5100,http://localhost:5102'
go run .
```

```powershell
# Portal
Set-Location 'D:\react_workspace\tis_frontend'
$env:VITE_BACKEND_URL = 'http://localhost:8081'
npm.cmd run dev:portal
```

```powershell
# PGI
Set-Location 'D:\react_workspace\tis_frontend'
$env:VITE_BACKEND_URL = 'http://localhost:8081'
npm.cmd run dev:pogonski
```

**Očekivano** — portal na `http://localhost:5100/`, PGI na `http://localhost:5102/pogonski-izvestaj/mesecni/priprema`. Prijava preko portala i direktan ulaz u PGI rade. **Stop** — neproveren Oracle identitet, neuspešan ping baze, preusmeravanje na pogrešan host, greška prijave ili cookie/CORS problem.

## 5. Read-only provere

Na istorijskim periodima koristiti samo pregled. Proveriti T1–T4, prazan T2 u martu 2020, pune datume, izbore osam komisija, pregled teksta, paging po grupama, pretragu, splitter, obe teme, direktan ulaz i F5. Proveriti postojeće izveštaje i PDF na reprezentativnoj ruti.

**Očekivano** — postojeći pregled i navigacija rade, a read-only pregled ne kreira zaključavanje. **Stop** — regresija prikaza, pristupa ili pogrešan testni identitet. Ne pokretati acquire ni SAVE za istorijske podatke.

## 6. Novi Oracle fixture za jul 2099.

Pratiti postojeći backend runbook `D:\go_workspace\ddn_rdc\docs\oracle\monthly-preparation-save\README.md` i koristiti parametre novog izvršavanja. Na poslovnom računaru u PowerShell-u generisati novu UTC oznaku:

```powershell
$runId = [DateTime]::UtcNow.ToString('yyyyMMddHHmmss')
Write-Host "Novi fixture run ID: $runId"
```

U TOAD-u prvo potvrditi svih šest Oracle identifikacionih parametara. U namenskoj PGI sesiji izvršiti PRECHECK za `2099-07` i novi run ID. Tek posle uspešnog precheck-a i odobrenja DML-a izvršiti CREATE sa `CREATE_TEST_FIXTURE`. Pod TED izvršiti VERIFY. Koristiti direktne parametre u privremenoj kopiji postojećeg `fixture.sql`; za PRECHECK i VERIFY odobrenje i liste su SQL NULL.

**Očekivano** — šest novih PI_DDD, sedam novih PI_DD slogova, T4 vidljiv kao jedna grupa bez API stavki i nula početnih lock i istorijskih slogova. Sačuvati nove GROUP/ITEM ključeve, svih sedam generisanih fizičkih ID-jeva i novi DATPRI marker. Lista UUID-jeva na početku je prazna. **Stop** — zauzet period, neusklađen identitet, nepoznat red ili nedostajući završni marker. Istorijski manifesti, run ID-jevi, fizički ID-jevi, UUID liste i `audit-cleanup.sql` iz zatvorene faze pripadaju prethodnom izvršavanju.

## 7. Lock i heartbeat na novom fixture-u

1. Kao ZAM u julu 2099. dvoklikom pokrenuti „Започни измене“. U Network panelu proveriti jedan acquire i prelazak u editovanje tek nakon uspešnog svežeg GET-a. Ne kopirati tokene.
2. Preći kroz T1–T4. Proveriti jedno zaključavanje meseca i heartbeat približno na 30 sekundi, bez novog acquire-a. U drugom tabu iste komisije proveriti vlasnika i odbijanje drugog lock-a. U zasebnom browser profilu druga komisija treba da može držati svoj lock.
3. Privremeno prekinuti vezu ili uspavati namenski tab. Proveriti da se uređivanje blokira dok lease ne potvrdi heartbeat. Za test isteka koristiti namenski lock i sačekati istek bez heartbeat-a.
4. Završiti sesiju bez draft-a. Očekivati release 204 i slobodan status. Odvojeno proveriti nepotvrđen odgovor pri mrežnom prekidu i eksplicitno ponovno oslobađanje posle oporavka.

**Stop** — više mutation zahteva po jednoj akciji, različit lock pri promeni tačke, uređivanje bez potvrde lease-a ili neočekivani slog u `PI_MM_LOCK`. Istekli lock red takođe se računa pri pripremi cleanup-a.

## 8. Upisni scenariji i kontrolisana Forms izmena

1. **ZAM** — na namenskim T1 stavkama promeniti grupni izbor iz razmaka u 1 ili NULL, OPIS, napomenu i vrstu kroz LOV. Proveriti da se izvorna vrednost ne menja. Proveriti T1 originalni EMPTY_CLOB i Unicode TEKST. Za T4 proveriti grupni izbor, TEKST i OPIST4 bez detaljnih stavki.
2. **VN** — sačuvati sopstveni grupni izbor i VN napomenu, vrstu i trajanje T1/T2 u HH:MM. Resetovati jednu korekciju na NULL. Proveriti da su ZAM i DV polja read-only za VN.
3. **DV** — sačuvati sopstveni izbor i DV korekciju za T3, uz DD:HH. Proveriti da je otvorena grupa sa poslednjeg dana vidljiva, a otvorena grupa pre poslednjeg dana odsutna. Probati nedozvoljeno trajanje bez slanja SAVE-a.
4. Proveriti batch koji uključuje red sa druge stranice ili izvan aktivne pretrage, no-op posle vraćanja originala, dvostruki klik i „Сачувај и настави“. Posle potvrđenog čuvanja proveriti svež GET, iste ili pravilno završene lease akcije i prikazane brojače.
5. **Forms konflikt** — uz poseban testni dogovor zabeležiti puni ključ i trenutnu vrednost namenskom Oracle proverom. ZAM u formi napravi draft za sopstveni KOM2. U nezavisnoj TED sesiji ponovo potvrditi šest parametara testne baze, pa direktno promeniti samo KOM2 tog fixture događaja. Ograničiti UPDATE na puni `DATIZV` do sekunde, `ID_S_TIPD`, `ID1`, novi `DATPRI` i prethodno potvrđenu vrednost, uz tačno jedan pogođen slog pre commit-a. Pokrenuti SAVE iz otvorene forme. Očekivati 409 i poređenje prvobitne, trenutne i predložene vrednosti. Proveriti da sporni batch nije promenio nijedno drugo polje niti upisao istoriju. Zabeležiti eksplicitnu rebase ili discard odluku. Ako se vraća simulirana SQL izmena, uraditi to u zasebnoj potvrđenoj TED transakciji samo pri poklapanju iste fixture oznake i trenutne vrednosti.
6. Za 408, abort tela i neuspešno čitanje posle potvrđenog SAVE-a prvo koristiti kontrolisane Node scenarije. Eventualna browser simulacija samo na novom fixture-u, uz beleženje nepotvrđenog ishoda i proveru istorije pre daljeg upisa. Ne prekidati Oracle bazu niti nasilno prekidati commit.

**Očekivano** — jedan SAVE po eksplicitnoj akciji, odgovarajući brojači i stabilni kodovi, blokiran duplikat batch-a pri nepoznatom ishodu i bez automatskog nastavka izlaska iz konflikta. **Stop** — svaki upis izvan novih ključeva, nepoznat ishod koji još nije razrešen, neočekivani HTTP kod ili potvrda čuvanja bez odgovarajućeg stanja i istorije.

## 9. Istorija, čišćenje i završna odluka

1. Pod TED čitati PI_DDD_HIST samo po šest punih ključeva grupa i PI_DD_HIST po sedam novih fizičkih ID-jeva. Za svaki uspešni SAVE uporediti `ID_OPERACIJE`, `NAZIV_POLJA`, sirove stare i nove vrednosti, autora/profil/komisiju i `IZVOR='WEB'`, `TIP_AKCIJE='U'`. Jedan UUID pripada celom batch-u. No-op, odbijen batch i direktna Forms izmena ne treba da imaju nove WEB istorijske redove. Za nepotvrđeni ishod ukrstiti log i SQL pre zaključka i pre odobravanja UUID-a.
2. Zatvoriti testne sesije i potvrditi nula lock slogova, uključujući istekle. Uporediti 6 osnovnih grupa, 7 fizičkih slogova, marker DATPRI, pune ključeve i isključivo novu listu UUID-jeva sa novim manifestom. Neočekivani slog, nepoznat UUID ili aktivni/istekli lock zaustavlja čišćenje. Koristiti postupak runbook-a za izgubljeni token uz zasebno DBA odobrenje, ako zatreba.
3. U novoj PGI sesiji izvršiti postojeći CLEANUP za `2099-07`, novi run ID, novih sedam ID-jeva u redosledu ITEM i isključivo potvrđene UUID-jeve. Potvrditi `COMMITTED|CLEANUP` i očekivane brojeve brisanja istorije. Pokrenuti postojeći POSTCHECK sa istim novim run ID-jem i sedam novih fizičkih ID-jeva. Očekivati `CLEAN|0|0|0|0|0`.
4. Iz nezavisnih sesija pod PGI i TED ponoviti read-only count provere. Po periodu `[DATE '2099-07-01', DATE '2099-08-01')` proveriti PI_DDD, PI_DD i PI_DDD_HIST prema DATIZV; PI_MM_LOCK proveriti po `PERIOD = DATE '2099-07-01'`. Dodatno proveriti novih sedam ID-jeva u osnovnoj PI_DD i PI_DD_HIST i novu UUID listu u obe istorijske tabele, nezavisno od perioda. Svaki broj mora biti nula. Ne koristiti stari `audit-cleanup.sql`.
5. Evidentirati SHA oba repozitorijuma, prolaz svih provera, uparene UUID-jeve i rezultat čišćenja. Prelazak na 91.7.E.3 zahteva potvrđene testove i build, read-only regresiju, stabilan lease i pouzdan rezultat SAVE-a/konflikta, potvrđenu istoriju i čisto završno stanje fixture-a, kao i zasebno odobrenje početka implementacije. Analiza očuvanja draft-a pri prinudnom gubitku autentifikacije ostaje obavezna pre te implementacije.
