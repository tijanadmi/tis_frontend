# 91.7 — Objedinjena verifikacija korekcija 09.12.2026.

**Aktuelni završni postupak:** odeljak „Poslovna verifikacija 24.12.2026.“ i završna lista provera A na kraju dokumenta. Raniji ciklusi ostaju istorijska evidencija.

Radni direktorijumi su `D:\go_workspace\ddn_rdc` i `D:\react_workspace\tis_frontend`. Sve upisne provere koriste odobreni EMSDB19CTEST, namenski julski fixture i testne naloge. Razvojnu verifikaciju voditi po redosledu ispod. Zabeležiti efektivne SHA vrednosti, prolaz/pad i potvrđene ID_OPERACIJE. Ne beležiti Oracle DSN, cookie-je, JWT ili lock tokene.

## 1. Preuzimanje izmena uz očuvanje lokalnog rada

Najpre sačuvati izlaz statusa i pregledati razliku lokalnih i dolaznih fajlova. Fast-forward je dozvoljen i sa lokalnim izmenama ako nema preklapanja. Worktree koristiti samo kada je potreban.

```powershell
$backend = 'D:\go_workspace\ddn_rdc'
$frontend = 'D:\react_workspace\tis_frontend'
foreach ($repo in @($backend, $frontend)) {
    git -C $repo status --short --branch
    git -C $repo fetch origin
    if ($LASTEXITCODE -ne 0) { throw "Fetch nije uspeo za $repo" }
    if ((git -C $repo branch --show-current) -ne 'main') { throw "Proveriti aktivnu granu za $repo" }
    git -C $repo merge-base --is-ancestor HEAD origin/main
    if ($LASTEXITCODE -ne 0) { throw "Fast-forward nije moguć za $repo" }
    $local = @(git -C $repo diff --name-only HEAD) + @(git -C $repo ls-files --others --exclude-standard)
    $incoming = @(git -C $repo diff --name-only HEAD origin/main)
    $overlap = @($local | Where-Object { $_ -in $incoming })
    if ($overlap.Count) { throw "Lokalni i dolazni fajlovi se preklapaju: $overlap" }
    git -C $repo merge --ff-only origin/main
    if ($LASTEXITCODE -ne 0) { throw "Ažuriranje nije uspelo za $repo" }
    git -C $repo rev-parse HEAD
    git -C $repo status --short --branch
}
```

Pregledati i ignorisane lokalne konfiguracije ako dolazni diff uvodi fajl na istoj putanji. Zaustaviti se pri svakom riziku prepisivanja. Potvrditi dostavljene SHA vrednosti pre pokretanja.

## 2. Node testovi i PGI build bez Oracle-a

```powershell
Set-Location $frontend
$feature = 'apps/pogonski-izvestaj/src/features/monthlyPreparation'
$services = 'apps/pogonski-izvestaj/src/services'

node --test "packages/api-client/src/apiFetch.test.js" `
  "$feature/preparationDraft.test.js" `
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
@('TIS_ORACLE_TEST','TIS_ORACLE_TEST_LOCK','TIS_ORACLE_TEST_LOCK_HTTP',
  'TIS_ORACLE_TEST_LOCK_CANCELLATION','TIS_ORACLE_TEST_LOCK_DIAGNOSTICS',
  'TIS_ORACLE_TEST_PREP_CLOB','TIS_ORACLE_TEST_PREP_SAVE',
  'TIS_ORACLE_TEST_PREP_SAVE_REPOSITORY','TIS_ORACLE_TEST_PREP_SAVE_HTTP') |
    ForEach-Object { Set-Item -Path "Env:$_" -Value '0' }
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
@('TIS_ORACLE_TEST','TIS_ORACLE_TEST_LOCK','TIS_ORACLE_TEST_LOCK_HTTP',
  'TIS_ORACLE_TEST_LOCK_CANCELLATION','TIS_ORACLE_TEST_LOCK_DIAGNOSTICS',
  'TIS_ORACLE_TEST_PREP_CLOB','TIS_ORACLE_TEST_PREP_SAVE',
  'TIS_ORACLE_TEST_PREP_SAVE_REPOSITORY','TIS_ORACLE_TEST_PREP_SAVE_HTTP') |
    ForEach-Object { Set-Item -Path "Env:$_" -Value '0' }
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

U TOAD-u prvo potvrditi svih šest Oracle identifikacionih parametara. U namenskoj PGI sesiji izvršiti PRECHECK za `2099-07` i novi run ID. Tek posle uspešnog precheck-a i odobrenja DML-a izvršiti CREATE sa `CREATE_TEST_FIXTURE`. Pod TED izvršiti VERIFY. Za direktno izvršavanje u TOAD-u koristiti privremenu kopiju `fixture.sql` i zameniti samo sedam ulaznih bind izraza SQL literalima. Za PRECHECK i VERIFY su `approval_input`, `item_ids_input`, `operations_input` i `exceptions_input` SQL `NULL`. Za CREATE je `approval_input := 'CREATE_TEST_FIXTURE'`, a sve tri liste ostaju `NULL`. Kroz F9 izvršiti blok bez završne samostalne `/`; za Script Runner koristiti `SET SERVEROUTPUT ON SIZE UNLIMITED` i završnu `/`.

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
3. U novoj PGI sesiji izvršiti postojeći CLEANUP za `2099-07`, novi run ID, novih sedam ID-jeva u redosledu ITEM i isključivo potvrđene UUID-jeve. Za redovni CLEANUP postaviti `approval_input := 'CLEANUP_TEST_FIXTURE'` i `exceptions_input := NULL`. Samo uz posebno odobrenje koristiti `CLEANUP_TEST_FIXTURE_WITH_IDENTITIES` i `exceptions_input` u formatu `PERIOD|RUN_ID|UUID|ID_USER|ID_KOR|ID_S_KOM` (zapisi odvojeni zarezom). Za POSTCHECK postaviti `approval_input`, `operations_input` i `exceptions_input` na `NULL`, uz isti period, run ID i fizičke ID-jeve. Potvrditi `COMMITTED|CLEANUP` i očekivane brojeve brisanja istorije. Pokrenuti postojeći POSTCHECK sa istim novim run ID-jem i sedam novih fizičkih ID-jeva. Očekivati `CLEAN|0|0|0|0|0`.
4. Iz nezavisnih sesija pod PGI i TED ponoviti read-only count provere. Po periodu `[DATE '2099-07-01', DATE '2099-08-01')` proveriti PI_DDD, PI_DD i PI_DDD_HIST prema DATIZV; PI_MM_LOCK proveriti po `PERIOD = DATE '2099-07-01'`. Dodatno proveriti novih sedam ID-jeva u osnovnoj PI_DD i PI_DD_HIST i novu UUID listu u obe istorijske tabele, nezavisno od perioda. Svaki broj mora biti nula. Ne koristiti stari `audit-cleanup.sql`.
5. Evidentirati SHA oba repozitorijuma, prolaz svih provera, uparene UUID-jeve i rezultat čišćenja. Prelazak na 91.7.E.3 zahteva potvrđene testove i build, read-only regresiju, stabilan lease i pouzdan rezultat SAVE-a/konflikta, potvrđenu istoriju i čisto završno stanje fixture-a, kao i zasebno odobrenje početka implementacije. Analiza očuvanja draft-a pri prinudnom gubitku autentifikacije ostaje obavezna pre te implementacije.

## 10. Redosled scenarija za 09.12.2026.

Prvo izvršiti korake 1–6. Pokrenuti po jedan zaseban browser profil za ZAM, VN i DV. Drugi korisnik ZAM koristi dodatni profil. Dva taba unutar običnog profila dele autentifikaciju. U periodu čekanja na access token ili lease koristiti druge profile za read-only ili za nepovezana komisijska polja. Oracle lease traje pet minuta, heartbeat 30 sekundi. Oracle DDL korak ne postoji.

Za svaki red evidentirati ID, komisiju, SHA, vreme, stvarni HTTP/UI rezultat i ishod odgovarajuće SQL provere iz odeljka 11. PASS znači da su sva navedena očekivanja ispunjena. FAIL prijaviti za odstupanje. BLOCKED koristiti kada nedostaje preduslov. Svaki P1 FAIL ili BLOCKED zaustavlja zavisne upise i nalaže proveru SQL stanja. P2 greška zaustavlja zavisni scenario, a neočekivan upis zaustavlja sve upise. P3 greška se evidentira i ostavlja nezavisne provere dostupnim.

| ID | Prioritet / profil | Akcija i preduslov | Očekivano |
| --- | --- | --- | --- |
| 01 | P1 ZAM | Svež fixture, slobodan period. Dvoklik na početak izmene. | Jedan POST 201. Uređivanje posle svežeg GET 200. SQL L: jedan slog sa korisnikom i komisijom ZAM. Bez istorije. |
| 02 | P1 ZAM | Preći sve tačke, sačekati dva heartbeat-a. | Jedan isti lock, PUT 200 približno svakih 30 s. L: DAT_LOCK isti, DAT_HEARTBEAT raste, rok približno 300 s nakon heartbeata. |
| 03 | P1 drugi ZAM | Dok je 01 aktivan kliknuti početak izmena ili proveriti pokušaj u drugom tabu sa statusom učitanim pre 01. | Status prikazuje prvog vlasnika. Ako acquire stigne do servera, 409. L ostaje isti. |
| 04 | P1 VN i DV | Paralelno otvoriti isti period u drugim profilima i preuzeti lock. | POST 201 po komisiji. L prikazuje odvojene slogove sa istim PERIOD i različitim ID_S_KOM. |
| 05 | P1 ZAM | Proveriti stvarni TTL u odobrenoj backend konfiguraciji. Ostaviti dva ciklusa obnove uz isti draft ili dve namenske promene. Izvršiti jedan SAVE pre isteka pa drugi posle obnove. | Refresh 200, prethodni lock i draft ostaju, nema poruke o ponovnoj prijavi nakon potvrde. PUT 200, po jedan POST SAVE 200 po kliku. L isti DAT_LOCK, H po jedan UUID po potvrđenom batch-u. |
| 06 | P1 ZAM | Oko roka obnove pokrenuti GET tačke ili statusa dok heartbeat dospeva. | Preklopljeni pozivi u tabu dele refresh. GET i heartbeat nastavljaju, bez duplog SAVE-a ili acquire-a. L potvrđuje isti lock. |
| 07 | P1 ZAM | Isključiti vezu samo ZAM profila, dok draft postoji. Vratiti vezu pre isteka. | Edit i SAVE blokirani bez mreže. Po povratku GET status nije dovoljan. Isti token dobija potvrđen heartbeat 200, draft ostaje. L isti DAT_LOCK, novi DAT_HEARTBEAT. |
| 08 | P1 ZAM | Sa draft-om ostaviti profil offline duže od DAT_EXPIRE prema L. U kompatibilnim profilima raditi 12–15. Vratiti vezu. | Heartbeat odbijen kao istekao lock, edit blokiran, draft vidljiv. Eksplicitni ponovni acquire, novi DAT_LOCK. Bez automatskog SAVE-a. |
| 09 | P1 ZAM | Tokom 08, u namenskoj potvrđenoj sesiji primeniti odobrenu Forms simulaciju iz odeljka 8 za polje draft-a. | Pri ponovnom acquire-u konflikt je vidljiv pre SAVE-a. Posle prihvatanja jedne vrednosti ostale izmene ostaju. G/H potvrđuju samo simuliranu izmenu bez WEB istorije. |
| 10 | P1 ZAM | Pokrenuti kontrolisanu simulaciju nepoznatog ishoda iz odeljka 12. | Nepoznat ishod, bez toasta, replay-a ili prelaska na drugi period. Proveriti G/I/H prema tome da li je server primio zahtev. |
| 11 | P1 ZAM | Sa čistim draft-om simulirati gubitak odgovora na release kroz isti kontrolisani pristup. | Prikaz nepotvrđenog oslobađanja, stari period. L potvrđuje stvarno stanje. Nastaviti tek nakon eksplicitne potvrde release-a i SQL provere. |
| 12 | P2 ZAM | T1 izmeniti izbor grupe sa dve stavke, OPIS i vrstu preko LOV, zasebno TEKST i napomenu. T2/T3 ponoviti dozvoljene izmene. | Izbor odmah na svim redovima grupe, izvorna vrsta ostaje. SAVE 200. G/I/H potvrđuju samo dozvoljena polja i jedan UUID po batch-u. |
| 13 | P2 VN/DV | U T1 upisati 24:00, u T2 29:57, u T3 02:23. Probati T1 24:01, T2 10:60, T3 02:24 i vrednost dužu od osam bajtova. | Validni SAVE 200. Nevalidno blokirano u formi, bez POST-a/H. I: TRAJ_VNO ili TRAJ_DV. |
| 14 | P2 VN/DV | Izabrati LOV, proveriti šifru i naziv, resetovati vrstu i trajanje. U drugoj komisiji pokušati izmenu tuđeg polja. | LOV GET 200 po tački, reset na NULL, efektivna izvorna vrednost. Tuđi editori odsutni, I/H samo sopstvene kolone. |
| 15 | P2 komisija sa pravom samo izbora | Preuzeti slobodan lock te komisije i promeniti samo svoj izbor za grupu sa više stavki. | Jedina dostupna izmena je sopstveni KOM. SAVE 200, G/H samo jedna grupna promena. |
| 16 | P2 ZAM | T4 promeniti izbor, TEKST i OPIST4. | Nema editora fizičke stavke. SAVE 200, G/H samo PI_DDD i PI_DDD_HIST, bez PI_DD izmena. |
| 17 | P2 ZAM | Za dva konflikta odvojeno izabrati vrednost iz baze i zadržavanje svoje izmene. Za drugi eksplicitno sačuvati. | Prva odluka uklanja samo konfliktno polje. Druga priprema novi original i čeka klik. Prvobitni 409 ne dodaje H. Potvrđeni SAVE dodaje samo očekivanu istoriju. |
| 18 | P2 ZAM | U jednom batch-u izmeniti dve stavke; na jednoj izazvati Forms konflikt. Potom vratiti odvojenu lokalnu izmenu na original. | 409 bez delimične izmene I/H. Vraćanje originala gasi izmenu. No-op bez promene DATIZM i H. |
| 19 | P2 ZAM | Sa draft-om izabrati drugu tačku, redom Ostani, Odbaci, Sačuvaj i nastavi uz svež draft između pokušaja. | Ostani čuva draft i tačku. Odbaci menja tačku bez H. Sačuvaj daje jedan SAVE 200 pa GET. L isti. |
| 20 | P2 ZAM | Ponoviti 19 za mesec. Kod prelaska na istorijski period koristiti samo pregled. Povratak na julski fixture zahteva novi acquire. | Ostani čuva filter i lock. Odbaci daje release 204 i promenu perioda bez H. Sačuvaj daje SAVE 200, release 204 pa novi GET. |
| 21 | P2 ZAM | Ponoviti 20 za godinu, uz eksplicitni Enter ili blur. Posebno ponoviti sa konfliktom i sa izgubljenim odgovorom na release. | Neuspešan SAVE ostavlja draft i stari period. Ako je SAVE uspeo, nepotvrđen release ostavlja stari period sa već potvrđenim SAVE-om, bez ponavljanja. |
| 22 | P2 ZAM | Brzo promeniti tačke više puta u režimu pregleda, pa ponoviti dok je dijalog otvoren. Usporiti GET kroz DevTools. | Poslednja potvrđena tačka prikazuje svoje podatke, stari odgovor ih ne prepisuje. Otkazani GET nema lažni HTTP 500 ni poruku. Za realnu grešku koristiti izolovani HTTP test. |
| 23 | P2 ZAM | Izmeniti red, promeniti selekciju, stranicu i pretragu. Sačuvati dok je prvobitni red nevidljiv. | Brojač ostaje, batch uključuje nevidljiv red. I/H odgovaraju punom batch-u. |
| 24 | P3 ZAM/VN/DV | Selektovati red, otvoriti izbor i LOV, uneti trajanje za VN/DV i promeniti fokus. | Inline editori samo u označenom redu i po pravima. Kontrole ne menjaju selekciju. Izvorna, korektivna i efektivna vrednost se razlikuju. |
| 25 | P3 ZAM | Pregledati donji panel za T1 pa T4. | Dve jasne celine, jedan prikaz napomene, ZAM upozorenje i nezavisni OPIS/TEKST. T4 samo grupa. |
| 26 | P3 ZAM | Pregledati status i dugmad u režimu pregleda, uređivanja, oporavka i gubitka. | Crveni status/vlasnik, plavi početak, zeleni SAVE, crveni/narandžasti okviri, narandžasti brojač. Privremena autentifikacija se razlikuje od gubitka. |
| 27 | P3 ZAM | Posle potvrđenog SAVE-a blokirati samo naknadni GET. Zatim ponovo učitati. | Jedan success toast, posebno upozorenje za čitanje. Edit ostaje blokiran do uspešnog GET-a. H potvrđuje SAVE. |
| 28 | P3 ZAM | Otvoriti modal za odbacivanje i konflikt, proveriti fokus i oba izlaza. | Jasne akcije, lokalni datum, crveni naslov konflikta, tri različite vrednosti i bez SAVE-a na klik „ЗАДРЖИ МОЈУ ИЗМЕНУ“. |
| 29 | P3 svi | Menjati temu, širinu i splitter, dok je red selektovan. Proveriti konzolu i dugme zajedničkog layout-a u portalu. | Čitljiv kontrast, funkcionalna selekcija, nezavisno skrolovanje, nema variation upozorenja. Nema DML-a u ovom koraku. |

## 11. Oracle provere uz tabelu scenarija

U TOAD-u sa potvrđenim identitetom primer bind vrednosti zameniti direktnim SQL literalima iz **novog** manifesta. Datum grupe mora sadržati sekunde. Za G, I i H sačuvati read-only snapshot pre i posle relevantnih scenarija. Očekivanja za H primeniti i na proveru konkretnih starih i novih vrednosti, bez zapisivanja celih tekstova u log.

```sql
-- L: u toku testiranja po namenskom mesecu, bez čitanja tokena
SELECT ID_S_KOM, ID_USER, ID_KOR, DAT_LOCK, DAT_HEARTBEAT, DAT_EXPIRE,
       CASE WHEN DAT_EXPIRE > SYSTIMESTAMP THEN 'ACTIVE' ELSE 'EXPIRED' END AS LOCK_STATE
FROM PGI.PI_MM_LOCK WHERE PERIOD = DATE '2099-07-01' ORDER BY ID_S_KOM;

-- G: po punom ključu i markeru za svih šest grupa
SELECT DATPRI, DATIZM, KOM1, KOM2, KOM3, KOM4, KOM5, KOM6, KOM7, KOM8,
       CASE WHEN KOM2 IS NULL THEN 'NULL' WHEN ASCII(KOM2) = 32 THEN 'SPACE' ELSE 'VALUE' END AS KOM2_STATE,
       ASCII(KOM2) AS KOM2_ASCII,
       OPIST4, CASE WHEN TEKST IS NULL THEN 'NULL' ELSE 'CLOB' END AS TEXT_STATE,
       DBMS_LOB.GETLENGTH(TEKST) AS TEXT_LENGTH
FROM PGI.PI_DDD
WHERE DATIZV = TO_DATE(:datizv, 'YYYY-MM-DD"T"HH24:MI:SS')
  AND ID_S_TIPD = :tipd AND ID1 = :id1
  AND DATPRI = TO_DATE(:run_id, 'YYYYMMDDHH24MISS');

-- I: ponoviti za ciljane fizičke ID iz manifesta
SELECT ID_PI_DD, DATPRI, DATIZM, VREPOC, VREZAV, TRAJ, OPIS,
       NAPOMENA_ZAM, NAPOMENA_VNO, NAPOMENA_DV,
       ID_S_VRPD, ID_S_VRPD_ZAM, ID_S_VRPD_VNO, ID_S_VRPD_DV, TRAJ_VNO, TRAJ_DV
FROM PGI.PI_DD
WHERE ID_PI_DD = :id_pi_dd AND DATPRI = TO_DATE(:run_id, 'YYYYMMDDHH24MISS');

-- H: istorija događaja i fizičke stavke
SELECT ROWIDTOCHAR(ROWID) AS HIST_ROW_ID, DATIZM, ID_OPERACIJE, ID_USER, ID_KOR,
       ID_S_KOM, IZVOR, TIP_AKCIJE, NAZIV_POLJA, STARA_VREDNOST, NOVA_VREDNOST
FROM PGI.PI_DDD_HIST
WHERE DATIZV = TO_DATE(:datizv, 'YYYY-MM-DD"T"HH24:MI:SS')
  AND ID_S_TIPD = :tipd AND ID1 = :id1;
SELECT ROWIDTOCHAR(ROWID) AS HIST_ROW_ID, DATIZM, ID_OPERACIJE, ID_USER, ID_KOR,
       ID_S_KOM, IZVOR, TIP_AKCIJE, NAZIV_POLJA, STARA_VREDNOST, NOVA_VREDNOST
FROM PGI.PI_DD_HIST WHERE ID_PI_DD = :id_pi_dd;
```

Za drugu komisiju u proveri izbora zameniti KOM2 odgovarajućom kolonom KOM1–KOM8. `HIST_ROW_ID` je fizički identifikator zapisa za ovaj snapshot. Za CLOB uporediti očekivanu dužinu i, po potrebi, sadržaj ciljanim `DBMS_LOB.COMPARE(TEKST, :expected_clob)` u sesiji. Rezultat 0 potvrđuje jednakost nepraznih ili praznih CLOB vrednosti; NULL proveriti zasebno. Za istoriju pregledati stare i nove vrednosti samo kada scenario to zahteva. U tehnički log upisati identifikator, dužinu i ishod poređenja.

Za završni POSTCHECK pod PGI i TED prebrojati PI_DDD, PI_DD i PI_DDD_HIST po poluotvorenom intervalu od DATE '2099-07-01' do DATE '2099-08-01', PI_MM_LOCK po PERIOD, PI_DD i PI_DD_HIST po novim ID_PI_DD i obe istorijske tabele po novim ID_OPERACIJE. Svi brojevi moraju biti nula. Primeniti redosled i rollback kriterijume iz odeljka 9. Posle neuspešnog POSTCHECK-a ne ponavljati CLEANUP napamet.

## 12. Lokalna simulacija nepoznatog ishoda

Koristiti Node.js 22 ili noviji i instalirani Chrome ili Edge. Dodatna instalacija npm paketa nije potrebna. Alat je u `tools/preparation-interceptor`, izvan Vite aplikacija. Koristi privremeni browser profil i slučajni lokalni DevTools port. Radi samo sa PGI originom `http://localhost:5102` i backendom `http://localhost:8081`.

1. Potvrditi šest parametara EMSDB19CTEST i read-only proveriti novi, odobreni fixture iz odeljka 6. G/I/H/L iz odeljka 11 su polazni snapshot. Uključiti i istekle lock slogove i zabeležiti aktuelne UUID-jeve.
2. Pokrenuti backend, portal i PGI prema odeljku 4. U četvrtom PowerShell prozoru pokrenuti:

```powershell
Set-Location 'D:\react_workspace\tis_frontend'
$browser = Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'
if (!(Test-Path -LiteralPath $browser)) {
    $browser = Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'
}
if (!(Test-Path -LiteralPath $browser)) { throw 'Podesiti putanju do instaliranog Chrome ili Edge browsera.' }
node tools/preparation-interceptor/run.mjs "$browser"
```

3. U novootvorenom browseru otvoriti `http://localhost:5100/`, prijaviti se ZAM testnim nalogom i otvoriti PGI za jul 2099. Interceptor startuje isključen. Koristiti samo jedan aktivan PGI tab za mutacije. Za A/B pripremiti stvarnu namensku izmenu. Za C/D bez draft-a izabrati promenu perioda koja zahteva release.
4. Neposredno pre klika ukucati jedno slovo **A**, **B**, **C** ili **D** i pritisnuti Enter. Izvesti odgovarajuću akciju jednom. Sačuvati samo jedan tehnički JSON rezultat, bez Network dump-a. Polje `interception` treba da bude `off`.

| Izbor | Akcija | PASS kriterijum |
| --- | --- | --- |
| A / 10 | SAVE | `intercepted=1`, `forwarded=0`, status null, `interrupted=true`. Nepoznat ishod, nacrt ostaje, bez success toasta ili ponovljenog SAVE-a. G/I/H ostaju isti. |
| B / 10 | SAVE | `intercepted=1`, `forwarded=1`, status 200, `interrupted=true`. UI prikazuje nepoznat ishod i zadržava nacrt. Nema success toasta, replay-a ili automatske navigacije. G/I/H potvrđuju izmenu i tačno jedan novi UUID za batch. Svež GET sam po sebi ne potvrđuje prethodni SAVE. |
| C / 11 | Promena perioda | `intercepted=1`, `forwarded=0`, status null, `interrupted=true`. UI ostaje na prethodnom periodu uz nepotvrđeno oslobađanje. L i dalje pokazuje prvobitni lock, osim prirodnog isteka. |
| D / 11 | Promena perioda | `intercepted=1`, `forwarded=1`, status 204, `interrupted=true`. UI ostaje na prethodnom periodu uz nepotvrđeno oslobađanje. L potvrđuje da je odgovarajući lock uklonjen. |

5. Označiti **FAIL** ako brojači, SQL ili UI odstupe, ako se mutacija ponovi, ili se prikaže uspeh bez odgovora. Ako backend vrati neočekivan status, alat ga dostavlja browseru i beleži `unexpected_backend_result`. Taj pokušaj je **BLOCKED** kao simulacija. Nedostupan browser, neuspešna prijava, neproveren fixture ili prekid CDP sesije takođe znače BLOCKED. Kod nepoznatog rezultata zaustaviti zavisne upise i prvo proveriti G/I/H/L.
6. Pre oporavka ukucati **OFF**. Sačuvati novi UUID potvrđen u SQL istoriji, za kasniji zasebno odobren CLEANUP. Za SAVE koristiti postojeći ekran za oporavak, sveže čitanje i potvrđen lease. Istovetan batch sa nepoznatim ishodom ne slati opet. Za RELEASE proveriti stanje lock-a i koristiti samo eksplicitno ponavljanje ili drugi postojeći postupak oporavka. Obnoviti preduslove pre narednog slučaja.
7. Ukucati **EXIT** ili pritisnuti Ctrl+C. Alat zatvara svoj browser i uklanja njegov privremeni profil. OFF dozvoljava da već prosleđeni zahtev završi bez namernog prekida. Zatvaranje alata ne menja stanje baze i ne izvršava release. Ne zatvarati alat dok je ishod aktivne mutacije nepoznat bez naknadne SQL provere.

Samostalni testovi alata bez Oracle-a:

```powershell
node --test tools/preparation-interceptor/*.test.mjs
# Dodatni Chromium test nad mock HTTP serverima. Pre pokretanja osloboditi 5102 i 8081.
$env:PGI_TEST_BROWSER = $browser
node --test tools/preparation-interceptor/*.test.mjs
Remove-Item Env:PGI_TEST_BROWSER
```

## 13. Istorijski zapis ciklusa — 09.12.2026.

**Arhiva završenog ciklusa.** Fixture 2099-07, RUN_ID 20261209094239, potpuno je očišćen. Fizički ID-jevi 1111022–1111028 i UUID-jevi tog ciklusa služe isključivo kao evidencija. Za nove provere koristiti novi manifest prema odeljku 6.

Potvrđene grane su isti lock kroz T1–T4, blokada drugog taba, paralelni ZAM/DV upisi različitih polja iste stavke, nezavisni release, višestruki refresh uz očuvan nacrt, oporavak posle kratkog prekida, istek i eksplicitni reacquire, Forms konflikt pre SAVE-a i zadržavanje izmene uz eksplicitni SAVE. Potvrđeni su ZAM T1–T3 s CLOB-om preko 4000 znakova, DV trajanje/vrsta/napomena/izbor, NULL reset, istorija, Ostani i Odbaci pri promeni tačke/meseca/godine i potvrda čuvanja.

## 14. Istorijski zapis ciklusa — 10–11.12.2026.

Na poslovnom računaru zabeleženi su frontend regresija 43/43 PASS, interceptor 8/8 PASS uključujući Chromium integraciju, production build 5/5 PASS, backend testovi bez Oracle opt-in-a, build i vet PASS i UI lista 6/6 PASS.

A–D su prošli SQL provere sa stvarnom aplikacijom i Oracle testnom bazom. A nije upisao podatke ni istoriju. B je upisao tačno jednom, bez dupliranja nakon oporavka. C je zadržao lock do eksplicitnog ponovnog RELEASE-a. D je obrisao lock, a ponovljeni RELEASE je prošao bez neželjenih posledica. Ovi rezultati važe za proverene grane.

Tadašnji plan obuhvatao je granice trajanja, oznake neuspešnih mutacija i fokus u obe teme. Ishodi ciklusa sačuvani su u odeljku 15.

## 15. Завршни резултати циклуса 09–11.12.2026. и циљане накнадне провере

Према достављеном извештају са пословног рачунара, 11.12.2026. су прошли frontend 44/44, interceptor 8/8 (укључујући Chromium), production build 5/5, go test ./... -count=1 (укључујући cmd/api, без Oracle opt-in тестова), go build ./..., go vet ./... и git diff --check. Локални полазни HEAD-ови су frontend 779d7878717b6c305528bc7a91d8ea14f9b7faf2 и backend 12cee977044f8bee582790565f0d5569a5479321.

| Област | Потврђено у циклусу |
|---|---|
| Закључавање | По комисији, двоклик шаље један acquire, исти lock кроз тачке, други језичак истог корисника остаје у прегледу. ZAM и DV су паралелно мењале различита поља исте ставке без преписивања, уз независни release. |
| Пријава и мрежа | Аутоматска обнова уз очуване локалне измене, један refresh за паралелне GET 401, наставак heartbeat-а после обнове, кратак и дуг прекид везе, очуване измене после губитка lock-а и поновни acquire са провером оригинала. |
| Чување и конфликт | Атомско чување и rollback на конфликту после симулиране Forms измене, прихват вредности базе, задржавање сопствене измене без аутоматског уписа и експлицитан SAVE после решења. Чување T1–T4, група и ставки, CLOB преко 4.000 знакова, NULL reset врсте и трајања. T4 ZAM је уписао KOM2, TEKST и OPIST4, уз очувану физичку PI_DD ставку. Враћање локалне вредности на оригинал је уклонило потребу за уписом. |
| Трајање | DV и VN: 40 провера, шест успешних чувања и један додатни VN NULL reset, без међусобног преписивања. T1 тачно пет ASCII знакова HH:MM до 24:00, T2 HH:MM са минутима 00–59 и без пословног максимума сати, T3 DD:HH са сатима 00–23, обе са лимитом осам бајтова. NULL је дозвољен; оригинали и формат се не прерачунавају. |
| Навигација и приказ | Остани, Одбаци и Сачувај за тачку, месец и годину. Очување измене скривене претрагом. Светла и тамна тема, ширина прозора, splitter и независни скрол. Потврђени SAVE приказује toast. Последња провера није показала variation упозорење. |
| Непознат исход | A и C пре прослеђивања, B после HTTP 200 и D после HTTP 204 уз прекид доставе одговора. Без аутоматског replay-а и лажне потврде. На SAVE-у локалне измене остају и могуће је читање стања; на RELEASE-у могуће је експлицитно поновити ослобађање. Поновљене визуелне провере A и C 11.12. су PASS. |

DEF01, DEF05 и DEF06 су функционално отклоњени у тестираним гранама. DEF02 и DEF04 нису поново репродуковани. UI13 је поново уочен при фокусу, променама стања и повремено првом клику на SAVE. UI14 је био отворен на крају тог циклуса. У G.2 је имплементиран и локално аутоматизовано потврђен. UI13 и даље чека практичну потврду. Oracle верификација TEST01 и TEST02 је NOT RUN.

Fixture 2099-07, RUN_ID 20261209094239, је очишћен. Физички ID-јеви и UUID-јеви тог manifest-а не смеју се поново користити. За будуће Oracle провере користити засебно одобрен нов fixture.

### Циљани редослед накнадних провера

1. P1 без Oracle-а. На целој страници са контролисаним mock одговорима проверити први клик на SAVE и тачно један захтев после прве измене, конфликта и обнове пријаве. Поновити на широкој и уској ширини, у обе теме, на врху и при скролу. Упоредити координате дугмета и циљ догађаја пре/после focus и blur прелаза.
2. P2 без Oracle-а. За VN и DV на T1–T3 унети неважеће трајање, фокусирати мишем и тастатуром, скроловати детаље и исправити унос. Порука мора бити видљива, без одсецања и промене геометрије; неважећа вредност не шаље SAVE. Проверити фокус у дијалозима и чување након промене странице табеле. Поновити interceptor suite и frontend build.
3. P1 у одобреном окружењу по потреби. Контролисано преклапање GET/heartbeat обнове, SAVE непосредно пре истека токена, два различита корисника исте комисије, неуспешан GET после потврђеног SAVE-а и непознат RELEASE током промене периода. Потврдити да нема replay-а или погрешне навигације.
4. P2 у одобреном окружењу по потреби. Допунити практичну матрицу свих осам комисија, директни backend no-op и поређење дугог CLOB-а знак по знак. Неактивна постојећа LOV вредност остаје BLOCKED док нема одобреног примера за T1–T3. Не понављати већ потврђене сценарије осим када их конкретна измена дотиче.

### Циљана провера 91.7.G.2 (до 30 минута)

1. **P1, 8 минута.** Први унос у Опис, Текст, Напомену, врсту и трајање. За сваки проверити да бројач и стара порука не померају дугме. Кликнути једном на доступно „Сачувај измене“. На одобреном новом fixture-у проверити један захтев и једну операцију у историји. Зауставити ако има понављања или клик изостане.
2. **P2, 8 минута.** VN и DV, T1–T3, светла и тамна тема, ужи и шири прозор. Унети неисправно трајање, проверити црвену ивицу, поруку уз поље, стабилне димензије, скрол, тастатурни фокус и блокаду чувања. Затим исправити унос и проверити да порука нестаје.
3. **P1, 9 минута.** Поновити први клик после решавања конфликта и обнове пријаве, користећи постојећи поступак из водича. Унапред започети чекање на истек пријаве или користити контролисан тестни одговор. Проверити исход у историји пре новог покушаја.
4. **P1, 5 минута.** Евидентирати PASS/FAIL, идентитет тестног циклуса и UUID-јеве. За CLEANUP користити нови инвентар и, само уз посебно одобрење, изузетке из Oracle runbook-а. Oracle провере ових корекција су NOT RUN до пословне верификације.

Локална аутоматска провера G.2 — 44/44 Node регресије, 8/8 interceptor сценарија са Chromium-ом, 1/1 Chromium регресија комплетне PGI странице и 5/5 production build-ова. Chromium користи синтетичке одговоре. Покрива VN и DV на T1–T3, светлу и тамну тему на 1280 и 800 px, геометрију при првој неважећој измени, први клик и један SAVE, претходну потврду, решавање конфликта и обнову пријаве после 401 без поновног слања SAVE-а. Ручна потврда клика у стварном окружењу, укључујући фокус на Опис, Текст, Напомену и листу врста, и даље је отворена.

### G.2 — arhivski plan poslovne verifikacije

| Korak | Aktivan rad | Postupak i kriterijum |
|---|---:|---|
| 1. Preuzimanje | 5 min | Odeljak 1. Na oba repozitorijuma pregledati preklapanja, primeniti fast-forward i potvrditi objavljene SHA vrednosti. |
| 2. Regresija | 5 min | Odeljci 2, 3 i 12. Pokrenuti Node testove, Chromium sa `PGI_TEST_BROWSER`, build svih pet aplikacija i Go test/build/vet bez Oracle opt-in-a. Zaustaviti zavisne provere pri FAIL ili BLOCKED. |
| 3. Istorijski podaci | 5 min | Odeljak 5. Otvoriti reprezentativni istorijski mesec u režimu pregleda i proveriti raspored, trajanje i odsustvo novog lock-a. |
| 4. Nov fixture | 8–12 min | Odeljak 6. Proveriti okruženje, zabeležiti novi UTC RUN_ID, uraditi PRECHECK, posebno odobreni CREATE i VERIFY pod TED. Sačuvati nov manifest i početne G/I/H/L rezultate. |
| 5. T3 | 5 min | Upit I za grupe 93–95. Očekivati početke 14.07. 05:04, 30.07. 00:00 i 19.07. 00:00. Samo 93 ima kraj 15.07. 07:04. Prvobitno očekivanje bilo je `01:02`, `02:00`, `02:00`. Za novu verifikaciju očekivati `1:02`, `2:00`, `2:00`. API prikazuje 93 i 94. Zaustaviti se ako CREATE provera UZMI_DAT_DEO ili inventar odstupa. |
| 6–7. UI i SAVE | 15–25 min | Primeniti ciljanu listu G.2. Proveriti stabilnost fokusa, validacionu poruku, tab i skrol, obe teme i prvi klik posle konflikta i obnove prijave. Po kliku proveriti jedan SAVE zahtev i, kod potvrđenog upisa, jedan UUID u istoriji. |
| 8. TEST01 | 10–15 min | Pripremiti istoriju sa potvrđenim autorom van podrazumevane liste i evidentirati njegovu tačnu trojku. Ako takav odobren profil nije dostupan, označiti proveru pozitivnog izuzetka kao BLOCKED. Proveriti odbijanja pre jednog konačnog pozitivnog izvršavanja. |
| 9. Čišćenje | 8–12 min | Zaustaviti testne sesije, potvrditi nula lock-ova, pokrenuti odobreni CLEANUP sa novim manifestom, POSTCHECK i nezavisne read-only provere pod PGI i TED prema odeljku 9. Pozitivan TEST01 je istovremeno konačni CLEANUP. |

Planirati **oko 60–85 min aktivnog rada**. Odvojeno računati **oko 10–20 min čekanja** na build, testove i prijavu, uz dodatno vreme stvarnog TTL-a ako se obnova prijave proverava prirodnim istekom. Tokom čekanja na obnovu raditi kompatibilne read-only provere u drugom profilu. Tabela pokriva ciljanu regresiju G.2.

**Arhivski G.2 postupak za negativne TEST01 provere.** Za novu verifikaciju neiskorišćenog izuzetka prednost ima read-only `CHECK_PURGE` iz odeljka G.3. Raniji koraci ispod služe kao evidencija. Koristiti zasebnu namensku PGI sesiju, identičan novi manifest i read-only inventar pre svakog pokušaja. Prvo probati neispravno odobrenje, neispravnu ili nepotpunu stavku, duplikat i pogrešan period, RUN_ID ili UUID. Zatim proveriti pogrešnu trojku i neiskorišćen izuzetak. Za potonje, uz ciljani unos zadržati odobreni stvarni istorijski zapis sa potvrđenim nestandardnim autorom čiji UUID namerno nije na listi operacija, kao nezavisnu prepreku brisanju. Prihvatiti PASS samo kad je dobijen očekivani razlog odbijanja; ako zaštitni zapis prvi izazove odbijanje, ciljanu granu označiti BLOCKED. Posle svakog pokušaja zahtevati odsustvo `COMMITTED|CLEANUP` i identične ključeve, fizičke ID-jeve, istorijske identifikatore i UUID-jeve u nezavisnom čitanju. Pri odstupanju odmah zaustaviti postupak i proveriti stanje bez ponavljanja. Za pozitivan CLEANUP vratiti kompletnu proverenu listu operacija.

### G.3 — radni ciklus 14.12.2026. i završne provere

Radni računar: Node 44/44, interceptor/Chromium 9/9, build 5/5, Go test/build/vet bez Oracle opt-in-a i diff PASS. Istorijski mart 2020. i novi julski fixture potvrdili su očekivane brojeve. UI13: prvi klik je potvrđen u testiranim slučajevima, povremeni pomak pri povratku iz TOAD-a ostao je otvoren. UI14: PASS za VN/DV, T1–T3, u obe teme. TEST01: 8 negativnih PASS, 6.2.9 BLOCKED, pozitivan CLEANUP i nezavisni POSTCHECK PASS. TEST02: lokalna TOAD korekcija potvrđena za jul. Fixture 2099-07 / 20261214110932, ID 1112001–1112007, očišćen je, sa svim UUID-jevima. Taj manifest se ne koristi u novom ciklusu.

1. **Kućni razvojni računar.** Izvršiti Node i lokalni Chromium iz odeljaka 2 i 12, build svih pet aplikacija preko `npm.cmd run build --workspaces --if-present` i Go provere iz odeljka 3. Osloboditi portove 5102 i 8081 za interceptor suite.
2. **Računar sa poslovnom mrežom.** Nakon odobrenog prenosa proveriti SHA oba repozitorijuma, pokrenuti aplikacije prema odeljku 4 i potvrditi istorijski read-only pregled prema odeljku 5. PGI prvo proverava identitet sesije i rezultate funkcije za oba meseca, zatim radi PRECHECK i CREATE sa novim run ID-jevima po Oracle runbook-u. TED radi nezavisni VERIFY i čita T3 original i vidljivost.
3. **Isti novi julski fixture.** Sa odobrenim nalozima testirati UI13: fokus editora, Alt+Tab povratak bez klika, zatim POVRATAK → klik na OPIS i POVRATAK → klik na SAVE, pa završetak rada. Ako je lease još u proveri, prvi klik ne sme poslati zahtev. Nakon potvrde jedan klik šalje tačno jedan SAVE. Za merenje uporediti toolbar, tabelu, detalje, splitter i scroll pre odlaska, tokom povratka i nakon potvrde. Proveriti UI15 na širokom i uskom ekranu u obe teme. Ponoviti UI14 i prvi SAVE nakon kontrolisanog konflikta iz odeljka 8, bez ponovnog slanja. Broj uspešnih SAVE zahteva povezati sa stvarnim UUID-jevima u istoriji.
4. **PGI i nezavisni TED.** Zatvoriti sesije i potvrditi nula lock-ova. Na julskom fixture-u izvršiti negativni i pozitivni CHECK_PURGE, sa TED snapshotom pre i posle svakog pokušaja. PGI zatim čisti oba perioda odvojeno. TED izvršava POSTCHECK za oba meseca i proverava sve fizičke ID-jeve i UUID-jeve. Za tačne komande, očekivane markere i FAIL/BLOCKED kriterijume pratiti backend `docs/oracle/monthly-preparation-save/README.md`, odeljak G.3.

Pre završnog ciklusa G.3 je bio otvoren do stvarne integracione verifikacije. Za novi TEST01 koristiti isključivo G.3 postupak sa `CHECK_PURGE` za proveru neiskorišćenog izuzetka.

Zatvaranje G.3 zahteva potvrđen UI13 bez neželjenog pomaka u stvarnom povratku, UI15 i UI14 regresiju, prvi SAVE posle konflikta, TEST02 za oba perioda iz odobrene verzije, ciljanu TEST01 granu i čist nezavisni POSTCHECK.

Nova lokalna G.3 regresija: Node 44/44, interceptor i full-page Chromium 9/9, build 5/5. U Chromium-u je sa zadržanim heartbeat odgovorom potvrđeno da se prethodni editor uklanjao. Posle korekcije editor ostaje onemogućen na svom mestu, geometrija i mereni skrol ostaju isti i klik na blokirani SAVE ne šalje zahtev. Prošli su i UI14, prvi SAVE nakon konflikta, obnova prijave bez ponavljanja SAVE-a i izlaz iz režima izmene. Stvarni Alt+Tab i OPIS bili su predviđeni korakom 3. Ishod je u završnom zapisu ispod.

Lokalno izvršavanje Go testova za `cmd/api` i `repository/oraclerepo` bilo je BLOCKED zbog Windows Application Control-a. Ponoviti ta dva paketa na poslovnom računaru u okviru Go regresije.

### G.3 — završni zapis praktične verifikacije, 15.12.2026.

**Status G.3: ZAVRŠENA.** Prethodni plan i rezultati ostaju evidencija svojih ciklusa. Verifikovane verzije su frontend `cf891d83de3e21dacaf294266cebdacfc329325d` i backend `934788add03fff6758ba01095ec0a3cdce1b8c01`. Oba repozitorijuma ažurirana su fast-forward postupkom uz očuvan lokalni rad.

| Provera | Rezultat i obuhvat |
|---|---|
| UI13 | **28/28 PASS.** Povratak iz TOAD-a bez klika i uz klik na OPIS, očuvanje lokalne izmene pri ponovnoj potvrdi zaključavanja, prvi SAVE i završetak režima izmene. Ranije pomeranje nije reprodukovano. Jedan klik poslao je SAVE sa HTTP 200, a RELEASE je zasebno potvrđen sa HTTP 204. Oracle je potvrdio izmenu OPIS-a stavke 1112016 i tačno jedan odgovarajući istorijski zapis. |
| UI14 | **21/21 PASS**, DV. T1 24:01 → 24:00, T2 29:60 → 29:57, T3 35:24 → 35:12. Poruka je vidljiva bez odsecanja i pomeranja tabele ili okolnih elemenata. Nevažeći unos blokira SAVE. Korekcije trajanja nisu sačuvane. VN pokriće potiče iz provere 14.12.2026. i automatizovanih testova. |
| UI15 | **6/6 PASS.** Svetla i tamna tema, širok i uzak prozor, pojavljivanje dugmeta za odbacivanje i promene statusnih poruka. |
| Prvi SAVE posle konflikta | **9/9 PASS**, ZAM, julski T1. Prvobitni KOM2 bio je razmak, lokalna izmena 1, a simulirana Forms izmena 0. HTTP 409 prikazao je sve tri vrednosti. Odbijeni SAVE nije menjao DATIZM niti kreirao istoriju. Zadržavanje lokalne izmene nije poslalo zahtev. Prvi eksplicitni klik je uspeo, uz istoriju 0 → 1. Još dva kasnija čuvanja KOM2 bila su namerna i zasebno evidentirana. |
| Backend regresija | Svi paketi PASS za `go test ./... -count=1`, uključujući `cmd/api` i `repository/oraclerepo`, uz isključen Oracle opt-in. Build, vet i diff check završili su kodom 0. LF/CRLF upozorenje za lokalni `go.mod` nije funkcionalni defekt. |

Dostavljeni Console ispis pokazao je GET 401 pri obnovi autentifikacije i očekivani 409 kontrolisanog konflikta. U dostavljenom ispisu nisu uočene nove JavaScript greške. Broj zahteva za obnovu tokena nije nezavisno ponovo proveren. Ovi rezultati pokrivaju ciljanu G.3 regresiju.

TEST02 je potvrđen iz verzije u repozitorijumu za jun i jul. TEST01 6.2.9 je direktno potvrđen read-only proverom neiskorišćenog izuzetka, a pozitivan CHECK_PURGE završio je bez promene inventara. Oba fixture-a su **CLEANED AND VERIFIED**. Oracle runbook sadrži arhivske manifeste i granice poređenja. E.3 čeka zasebno odobrenje.

## E.3.3.A – Navigaciona zaštita PGI

Istorijski rezultat pre A.1 i A.2. Aktuelni kriterijumi i rezultati su u odeljku [E.3.3.A.2](#e33a2).

Lokalni rezultat 15.12.2026. na Node 24.19.0 i Chrome 158.0.8127.108. Polazni frontend je `ead17b100f3dad0612b6d8a61b25cd75efc9b9ad`, backend `3435b8b2b7bc3a0c636bf58b9fd4f8f1ff2560f9`. Vite i CDP koriste stvarnu PGI aplikaciju i lokalne simulirane API odgovore. Portal se presreće u CDP. Nije potrebna Oracle konekcija.

Iz korena frontend repozitorijuma u PowerShell-u

```powershell
$env:PGI_TEST_BROWSER = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$p = "apps/pogonski-izvestaj/src"
$d = "$p/features/monthlyPreparation"
$u = "tools/preparation-interceptor/monthlyPreparationUI.browser.test.mjs"
node --test "$d/preparationDraft.test.js" "$d/preparationEditSession.test.js" "$p/services/preparationMutationTransport.test.js" "$p/services/pgiLogout.test.js" "$p/pgiNavigationCoordinator.test.js" packages/api-client/src/apiFetch.test.js tools/preparation-interceptor/browser.test.mjs tools/preparation-interceptor/interceptor.test.mjs
node --test $u
npm.cmd run build
git diff --check
```

Bez PGI_TEST_BROWSER browser testovi se preskaču. Za punu matricu ostaviti PGI_SCENARIO nepodešen. Opcioni filter PGI_SCENARIO=A29 bira scenarije sa tom oznakom.

- PASS 58/58 u prvoj grupi uključujući postojeće testove draft-a, kontrolera, transporta, apiFetch, interceptora i stvarnih Chromium prekida.
- PASS za postojeći full-page G.3 test kroz šest kombinacija širine, teme, komisije i tačke. Obuhvata prvi klik na SAVE, validaciju bez pomeranja, fokus, lease, dugmad i konflikt.
- Nova navigaciona grupa ima 14/15 uspešnih podtestova. Komanda za celu stranicu izlazi sa kodom 1 zbog A29. Node prijavljuje i neuspeh roditeljske grupe.
- PASS za produkcijski build svih pet aplikacija i git diff --check.

| ID | Status | Dokaz |
|---|---|---|
| A01 | PASS | Direktno otvoreno svih 16 putanja, provereni URL, prikaz i odgovarajuća ruta. |
| A02 | PASS | Nepoznata putanja završava na indeksu ispod basename-a. |
| A03 | PASS | Sidebar iz pregleda otvara dnevni izveštaj. |
| A04 | PASS | Sa draft-om otvoren jedan dialog. |
| A05 | PASS | Back uz draft vraća URL pripreme i otvara izbor. |
| A06 | PASS | Forward uz draft ostaje na pripremi do odluke. |
| A07 | PASS | Programski router.navigate otvara isti dijalog. |
| A08 | PASS | Ostani posle Back čuva URL i omogućen SAVE. |
| A09 | PASS | Forward pa Back vodi prvom cilju, history indeks raste za jedan. |
| A10 | PASS | Sidebar pa portal i logout završavaju samo na prvom cilju, jedan RELEASE. |
| A11 | PASS | Oba portal linka otvaraju dijalog. |
| A12 | PASS | Osam modifikovanih klikova na oba linka bez preventDefault iz PGI, bez RELEASE-a. Provereni i mesec, godina, ostanak i promena tačke. |
| A13 | PASS | Čista sesija ostaje na pripremi do odgovora na RELEASE. |
| A14 | PASS | Jedan SAVE pa jedan RELEASE pre dnevnog izveštaja. |
| A15 | PASS | Odbacivanje nastavlja POP uz jedan RELEASE bez SAVE-a. |
| A16 | PASS | Ostani zadržava editor i mogućnost čuvanja. |
| A17 | PASS | Navigacija tokom odloženog SAVE-a ne šalje drugi SAVE. |
| A18 | PASS | Posle zadržavanja konfliktne izmene ostaje jedan SAVE do eksplicitnog novog čuvanja. |
| A19 | PASS | Nepoznat SAVE i pokušaj odjave ne šalju RELEASE ili logout pre odluke. |
| A20 | PASS | Drugi zahtev za navigaciju tokom odloženog RELEASE-a ne menja cilj i ne duplira mutaciju. |
| A21 | PASS | Upozorenje i ponovna provera posle neuspeha, ukupno jedan RELEASE. |
| A22 | PASS | Eksplicitno napuštanje nastavlja prvobitni cilj i uklanja lokalnu sesiju. |
| A23 | PASS | Kontroler odbija napuštanje sa draft-om, nepoznatim SAVE-om, aktivnom mutacijom ili bez potvrde. |
| A24 | PASS | Zakasneli heartbeat i 600 s simuliranog vremena ne vraćaju lease. |
| A25 | PASS | Odlazak čeka odloženi ACQUIRE pa šalje jedan RELEASE. |
| A26 | PASS | Čista odjava uz prekinuto telo odgovora šalje jedan POST. Granica HTTP transporta izdvojena u A29. |
| A27 | PASS | Odjava sa draft-om prolazi kroz odluku i RELEASE. |
| A28 | PASS | Nastavak odjave tek posle potvrde upozorenja. |
| A29 | FAIL | Prekid tela odgovora prolazi. Kod prekida pre zaglavlja jedan JS poziv proizvodi sedam HTTP POST zahteva u simulaciji. |
| A30 | PASS | Ponovna provera šalje samo GET, bez obnove i prikaza poslovnog sadržaja. |
| A31 | PASS | Odložena obnova završava pre POST-a, zakasneli 401 ne pokreće obnovu. Nepouzdana obnova ne potvrđuje odjavu. |
| A32 | PASS | Dvostruki klik daje jedan POST u scenariju prekida tela odgovora. |
| A33 | PASS | Page.reload izaziva native upozorenje, odbijanje ostavlja SAVE dostupan. |
| A34 | PASS | Page.close izaziva upozorenje bez RELEASE-a. Zatvaranje je otkazano u testu. |
| A35 | PASS | Odobreni portal i potvrđena odjava stižu na očekivane adrese bez dodatnog upozorenja. |
| A36 | PASS | Zajednički layout bez PGI handlera zadržava portal href i podrazumevani refresh i replay nakon 401. Ostale aplikacije proverene buildom. |

### Istorijski nalaz A29 pre promene kriterijuma

Test odvojeno broji JavaScript pozive fetch i primljene HTTP zahteve. Pri trenutnom zatvaranju konekcije pre zaglavlja zabeležen je jedan poziv iz aplikacije, sedam prijema na lokalnom HTTP serveru i jedan GET statusa. Ponovljeno i sa JSON telom POST-a. Broj zavisi od transporta. Test namerno i dalje zahteva jedan prijem. Nema dokaza da će isti broj biti ponovljen kroz produkcijski HTTPS. Aplikacija ne ponavlja POST sama, ali ne može garantovati tačno jednu isporuku preko mreže.

Pre prihvatanja ponoviti oba prekida na poslovnom računaru kroz kontrolisani HTTP i testni HTTPS posrednik. Uporediti CDP i serverske brojače bez beleženja vrednosti kolačića. Ako je zahtevan jedan poslovni efekat uprkos ponovljenoj isporuci, posebno razmotriti serversku deduplikaciju po identifikatoru namere i bezbedno vraćanje istog odgovora. To ne garantuje jedan fizički prijem. Nije menjana backend implementacija niti oslabljen kriterijum.

Za ručnu proveru ponoviti direktne rute, Back/Forward u oba smera, portal u istom i novom tabu, očuvanje nacrta pri odustajanju, konflikt, nepoznat SAVE i RELEASE i odjavu tokom obnove. Pratiti redosled mutacija, URL, vidljivost prethodnih podataka i native upozorenja. Posebno proveriti konkurentnu obnovu u drugom tabu i kolačiće na HTTPS. Koristiti kontrolisane podatke bez stvarnih poslovnih upisa. E.3.3.A čeka pregled, E.3.3.B nije započeta.

## E.3.3.A.2

Tehnička revizija E.3.3.A.1 je završena i prihvaćena. Korekcije E.3.3.A.2 su implementirane i lokalno automatizovano verifikovane. Prihvaćene su implementacija i lokalna automatizovana verifikacija E.3.3.A. Na poslovnom računaru 21.12.2026. izvršen je 21 planirani test. Svi su funkcionalno uspešni. Prijavljen je UI-16. Predstoji ciljana praktična regresija. Faza E.3.3.A nije formalno zatvorena. E.3.3.B nije započeta.

Prethodni FAIL po kriterijumu jednog fizičkog prijema ostaje u istoriji. U A.1 lokalni Chrome na HTTP i HTTPS preko HTTP/1.1 bez proxy-ja ponovio je isporuku pre zaglavlja. U PGI je zabeleženo šest korišćenih veza i jedna nova. U izolovanom testu bez korišćenih veza bio je jedan prijem, sa dve korišćene tri. Pre zaglavlja sintetički kolačići su ostajali, posle zaglavlja mogli su već biti obrisani. Zakasneli odgovor odjave obrisao je i noviji par. Zato K-05 meri svaki nivo posebno.

### Ponovljena lokalna regresija

- PASS 70/70 za osam test fajlova iz PGI, api-client i preparation-interceptor izuzev full-page fajla. PASS 22/22 po Node brojaču za node --test tools/preparation-interceptor/monthlyPreparationUI.browser.test.mjs uključujući roditeljsku grupu, G.3 i produkcijski PGI. Lokalni Chromium i simulirani API. U razvojnoj proveri K-03 početni neuspeh je izazvala nasleđena simulacija neuspešnog RELEASE-a. Posle izolovanja postavke prošli su pojedinačni i kompletan test.
- PASS za A01–A28 i A30–A36 u obimu gornje matrice. A23, A24 i A31 uključuju Node testove. A36 obuhvata zajednički layout bez PGI handlera i transport. PASS npm run build za dispečerski dnevnik, PGI, portal, rad zaštite i sheme.
- K-01 PASS. Simulirani sat i odloženi odgovori 200, 401 i 503 pre i posle 15 s završavaju uz signed_out. Za aktivnu obnovu ponovljeni klikovi ne šalju ništa. Nepouzdan transport ostaje nepotvrđen i uz signed_out. Provereni session_present, eksplicitno ponavljanje, timeout POST-a, kasni 401 i višestruki klikovi.
- K-02 PASS. Za pet sintetičkih kombinacija nema provere korisnika ili obnove. Važenje stvarnog tokena nije testirano.
- K-03 PASS. Ostani čuva popunjen keš i mogućnost SAVE-a. Otvoren Devtools sa podacima pripreme nestaje sa dijalozima i editorom. Oba aktivna signala su otkazana. Posle kasnog uspeha i greške broj query zapisa ostaje nula, panel nema pristupnu kontrolu u DOM-u, provera ishoda radi. Produkcijski paket je proveren kroz DOM i tok odjave, direktan pregled QueryClient-a samo u razvoju.
- K-04 PASS. Mesec pa Back, programski prelaz i logout uz čuvanje daju jedan SAVE i jedan RELEASE. Godina pa Forward i logout uz odbacivanje daju samo RELEASE. Tačka pa portal, sidebar pa mesec, Back pa tačka i logout pa period uz Ostani čuvaju draft bez mutacija. Provereni jedan dijalog, prvobitni URL, indeks i dužina istorije, bez odložene druge namere. Nepoznat SAVE ostaje jedan do odluke. Posle neuspelog RELEASE-a drugi RELEASE sledi tek ručno kroz toolbar. Prošli su i read-only provera i uslovno napuštanje REV-03.

### K-05 i A29

| Scenario | JS POST | CDP POST | Prijemi POST | GET status | Refresh |
| --- | ---: | ---: | ---: | ---: | ---: |
| Normalan odgovor pojedinačno za važeći, istekao, samo refresh, samo access i bez kolačića | 1 | 1 | 1 | 0 | 0 |
| Pre zaglavlja samo prvi prijem | 1 | 1 | 2 | 0 | 0 |
| Pre zaglavlja svaki prijem | 1 | 1 | 7 | 1 | 0 |
| Posle zaglavlja signed_out | 1 | 1 | 1 | 1 | 0 |
| Posle zaglavlja session_present pre odluke | 1 | 1 | 1 | 1 | 0 |
| Isti slučaj ukupno posle eksplicitnog ponavljanja | 2 | 2 | 2 | 1 | 0 |

A29.1 PASS jedan fetch po odluci. A29.2 PASS bez automatskog ponavljanja iz aplikacije. A29.3 PASS samo GET statusa bez obnove. A29.4 PASS statički pregled ddn_rdc cmd/api/server.go i user_handlers.go na 3435b8b. Za isti kontekst logoutUser ponavlja clearAuthCookies za oba imena sa MaxAge -1 i JSON odgovor bez poslovnog upisa ili izdavanja tokena. Tehnički zapisi se mogu ponoviti. Izvršavanje stvarnog handlera NOT RUN. A29.5 PASS u obimu K-03.

### Praktična provera na poslovnom računaru

Raniji predlog pre provere 21.12.2026. Aktuelni obim i preostali koraci su ispod. U testnom okruženju ponoviti pet kombinacija kolačića, odloženi refresh, prekide pre i posle zaglavlja i ručnu proveru. Porediti pet brojača kroz instalirani proxy i dostupne protokole, bez beleženja tajni. Proveriti Domain, Path, Secure, HttpOnly i SameSite. Odvojeno ispitati kasni refresh u drugom tabu i kasni logout uz novu prijavu. Ponoviti brze Back/Forward kombinacije uz lokalni dijalog, konflikt, nepoznat SAVE i RELEASE, proveriti istoriju, keš i prijavu. U ostale četiri aplikacije praktično proveriti prijavu, obnovu, portal i odjavu. [Sedam otvorenih rizika i granice zaštite](MONTHLY_PREPARATION_EDITING_PLAN.md#otvoreni-rizici-pre-produkcije) ostaju na snazi.

## UI-16

### Poslovni računar, 21.12.2026. – dostavljeni rezultati E.3.3.A

Stvarni frontend i backend, Oracle testna baza, jul 2099, korisnik komisije ZAM. Izvršen je 21 planirani test. Svi su funkcionalno uspešni, uz povremeni drugi klik na „ОСТАНИ“ ili „САЧУВАЈ И НАСТАВИ“ posle povratka fokusa. Rezultati su grupni. Nisu dodeljeni retroaktivni identifikatori.

Potvrđeni su kontrolisani odlazak iz pripreme, očuvanje lokalnih izmena pri ostanku, odbacivanje ili čuvanje uz nastavak navigacije i kontrolisana odjava. Brze višestruke namere u proverenim scenarijima nisu duplirale mutacije. Network je potvrdio uspešne SAVE, RELEASE, ACQUIRE i LOGOUT. Ponovno učitavanje potvrdilo je sačuvane izmene. Među oznakama u OPIS-u bile su TEST_NAV_SAVE, TEST_LOGOUT_SAVE i TEST_RAPID_NAV_SAVE.

| preparation-interceptor | intercepted | forwarded | backendStatus | interrupted |
| --- | ---: | ---: | --- | --- |
| C | 1 | 0 | null | true |
| D | 1 | 1 | 204 | true |

- C. Dijalog „Ослобађање закључавања није потврђено“ nije prijavio uspeh. Mogući su ostanak, eksplicitna provera bez ponavljanja RELEASE-a, ručni pokušaj oslobađanja i odlazak uz upozorenje da zaključavanje može trajati do isteka. Posle isteka novi ACQUIRE je vratio 201, redovni RELEASE 204, a kontrolni SELECT nije vratio redove.
- D. Backend je oslobodio zaključavanje, a frontend zbog izgubljene potvrde prikazao isti dijalog. Posle eksplicitne provere i nastavka korisnik je stigao na početnu stranicu mesečnog izveštaja.
- C pri odjavi. Ponuđeni su „ОСТАНИ“, „ПРОВЕРИ ПОНОВО“ i „НАСТАВИ ОДЈАВУ“. Izbor nastavka uz upozorenje doveo je do jednog vidljivog LOGOUT 200 i stranice za prijavu TIS portala. Nije uočeno automatsko ponavljanje RELEASE-a. Posle ponovne prijave jul 2099. bio je slobodan u režimu pregleda.

Oracle provere 21.12.2026. potvrdile su da se napušteno zaključavanje više nije produžavalo.

| Tok C | Poslednji heartbeat | Istek | AKTIVNO | ISTEKLO |
| --- | --- | --- | --- | --- |
| Napuštanje stranice | 14:10:42 | 14:15:42 | 14:12:49 | 14:20:59 |
| Nastavak odjave | 14:32:14 | 14:37:14 | 14:34:51 | 14:38:17 |

### Lokalna reprodukcija i korekcija

Chromium, simulirani API, stvarna promena aktivnog taba i CDP miš. Povratak izaziva visibilitychange i focus, GET korisnika i ponovnu potvrdu lease-a. Dok je heartbeat zadržan, confirmLease privremeno uklanja potvrdu, faza postaje uncertain i canSave je false. Pre izmene se dugme za čuvanje uklanjalo iz DOM-a. Centar „Остани“ pomerio se sa x=722,10 na 572,45 i klik na prvobitnom mestu je promašio. Prethodno dugme za čuvanje izgubilo je geometriju. Dodatni simulirani focus između pritiska i otpuštanja miša uz završen heartbeat pre otpuštanja prekinuo je klik na zamenjenom elementu. Oba slučaja su reprodukovana zasebno. Nema dokaza o resetovanju namere ili ponovnom montiranju celog dijaloga.

Korekcija zadržava dugme za čuvanje i onemogućava ga istim pravilom koje je ranije upravljalo njegovim prikazom. Klik dok je čuvanje onemogućeno ne čeka u redu. Nema tajmera ili ponavljanja. Posle izmene centri su stabilni na x=722,10 i 408,33. Prvi klik na „Остани“ zadržava 01:30 bez mutacija. Prvi klik na omogućeno čuvanje daje jedan SAVE pa jedan RELEASE i prvobitni dnevni izveštaj uprkos pokušaju prelaska na pogonski. U oba testa provereni su auth GET, ista otvorena instanca dijaloga i ciljni element za pointerdown i click. Stvarni Alt+Tab na poslovnom računaru ostaje za potvrdu.

Završna lokalna provera 21.12.2026. PASS 70/70 Node i interceptor, 24/24 full-page Chromium po Node brojaču sa roditeljskom grupom i 5/5 buildova. G.3 obuhvata geometriju i prvi klik uz heartbeat, validaciju trajanja VN/DV za T1–T3 i toolbar u svetloj širokoj i tamnoj užoj varijanti (UI13–15). Prošli su konflikt, nepoznat SAVE, obnova posle 401 bez ponavljanja, nepotvrđen RELEASE i odjava. A29 pre svih zaglavlja ponovo je dao 1 fetch, 1 CDP, 7 prijema, 1 GET statusa i 0 obnova. Nema završnih FAIL ili BLOCKED. Praktična provera korekcije tada je još bila NOT RUN.

### Plan koji je prethodio završnoj proveri 22.12.2026.

Tabela čuva prvobitni plan. Ishodi izvršavanja su u završnom zapisu ispod. Ukupno 40 min uključujući 5 min pripreme. Na poslovnom računaru proveriti verziju sa korekcijom, koristiti ZAM, testni jul 2099. i odobrenu testnu stavku sa promenljivim OPIS-om. Zabeležiti početnu vrednost, istoriju i stanje zaključavanja samo čitanjem. Uključiti Network Preserve log, interceptor OFF. Ne brisati prethodne podatke. Za svaki novi SAVE koristiti prepoznatljivu dopunu na namenskoj stavci. Beležiti cilj, status dugmeta u trenutku klika, broj zahteva, ishod i vreme. Ako se pojavi nepoznat ishod, prekinuti korake i proveriti stanje bez ponavljanja upisa.

| ID i vreme | Cilj i dodatni preduslov | Koraci i očekivanje | Network | Oracle, samo čitanje |
| --- | --- | --- | --- | --- |
| A-UI16-01 · 6 min | Ostani, aktivna izmena OPIS-a | Izabrati dnevni izveštaj, preći u TOAD i nazad preko Alt+Tab, odmah jednom kliknuti „ОСТАНИ“. Ponoviti iz drugog taba i u užem prozoru. Dijalog se zatvara, draft, URL i editor ostaju. | Pratiti auth i heartbeat, bez SAVE, RELEASE ili LOGOUT. | Isti aktivan lock, bez promene OPIS-a i istorije. |
| A-UI16-02 · 8 min | SAVE i prvi cilj, važeći draft | Izabrati dnevni izveštaj, promeniti tab i vratiti se. Dok je dijalog otvoren pokušati Back. Jednom kliknuti omogućeno čuvanje. Sačekati prvi cilj, pa ponovo učitati pripremu. | Jedan uspešan SAVE pa jedan RELEASE, bez LOGOUT. Pre potvrda nema odlaska. | Proveriti dopunu OPIS-a, jednu odgovarajuću promenu u istoriji i odsustvo lock-a. |
| A-UI16-03 · 7 min | Privremena zabrana i stabilan raspored, novi draft | Uključiti usporenje mreže u DevTools. Otvoriti promenu meseca, promeniti tab i vratiti se. Tokom provere pokušati klik na onemogućeno čuvanje. Po potvrdi proveriti da nema naknadne akcije, izabrati Ostani. Vratiti normalnu mrežu. | Vidljiv heartbeat u toku, nema mutacija draft-a ni RELEASE ili LOGOUT. Ako blokada nije opažena, evidentirati BLOCKED. | Lock i dalje pripada testnoj sesiji, bez nove promene podataka. |
| A-UI16-04 · 6 min | Odbacivanje i istorija, postojeći draft i prethodna ruta | Otvoriti Back, vratiti fokus iz druge aplikacije, jednom izabrati odbacivanje. Proveriti prvobitni cilj i Forward nazad na pripremu bez draft-a. | Jedan RELEASE bez SAVE i LOGOUT. | Nema lock-a ni nove istorije, OPIS je prethodno sačuvan. |
| A-UI16-05 · 8 min | Odjava, novi važeći draft | Otvoriti odjavu, Alt+Tab, Ostani. Ponovo otvoriti odjavu, promeniti tab, vratiti se i jednom izabrati omogućeno čuvanje. Proveriti prijavu portala i posle prijavljivanja učitati period. | Prvi izbor bez mutacija. Zatim po jedan aplikativni SAVE, RELEASE i LOGOUT tim redom. | Jedna odgovarajuća promena, očekivani OPIS, nema lock-a. |

Za zatvaranje pregledati rezultate, razrešiti eventualni FAIL ili BLOCKED i pribaviti posebno odobrenje. Ostalih 21 provera ne ponavlja se u celini.

### Kasnije provere – izvan procene za A, sve NOT RUN

Predložene procene podrazumevaju pripremljeno izolovano okruženje i odobrene scenarije. Nisu uslov za zatvaranje A.

| ID i procena | Preduslov, cilj i postupak | Očekivanje i Network | Oracle |
| --- | --- | --- | --- |
| B-AUTH-01 · 20 min | Tek posle odobrenja i implementacije B. Sa testnim identitetima i draft-om izazvati istek prijave, sprovesti odobreni oporavak pa proveriti promenu identiteta. | Proveriti 401, obnovu i identitet po budućem ugovoru, bez automatskog SAVE-a ili otkrivanja tuđeg draft-a. | Proveriti vlasnika lock-a i odsustvo nenamernog upisa. |
| INT-01 · 25 min | E.3.4, posle integracije. Iz portala otvoriti PGI, rešiti draft, vratiti se u portal i proveriti prijavu, obnovu i odjavu u ostale četiri aplikacije. | Pratiti rute, auth i logout u svakoj aplikaciji, bez neželjenog PGI toka ili duplih mutacija. | Proveriti očekivanu istoriju i završetak PGI zaključavanja. |
| PRE-01 · 30 min | R01–R02, izolovana dva taba i kontrola odlaganja. Odvojeno pustiti stari refresh posle odjave i stari logout posle nove prijave. | Porediti redosled odgovora, Set-Cookie bez vrednosti i stanje sesije. Povratak stare ili gubitak nove sesije zahteva odluku pre produkcije. | Nije potrebna za kolačiće. |
| PRE-02 · 35 min | R03–R05, testni proxy i podržani protokoli. Ponoviti pet kombinacija kolačića i prekide pre i posle zaglavlja. | Uporediti pet A29 brojača i atribute kolačića, HTTP/1.1, HTTP/2 i HTTP/3 gde su dostupni. Bez aplikativnog retry-ja, beležiti fizičke prijeme. | Uporediti poslovno stanje pre i posle ponovljene isporuke u istom kontekstu. |
| PRE-03 · 15 min | R07, istorija sa rutama u oba smera i draft. Više puta brzo smenjivati Back/Forward tokom lokalne odluke, odustati, zatim ponoviti uz nastavak. | Očuvani indeks i prvi cilj, bez naknadne druge namere. Brojati SAVE i RELEASE prema odluci. | Proveriti broj promena i lock prema odluci. |

R06 pokriva INT-01. Za R01 i R02 ostaju potrebne zasebna analiza i odluka čak i ako pojedinačni pokušaj ne reprodukuje problem.

## E.3.3.A – završna praktična verifikacija UI-16, 22.12.2026.

**E.3.3.A je završena i prihvaćena. UI-16 je otklonjena i automatizovano i praktično verifikovana.** Poslovni računar sa Oracle testnom bazom koristio je frontend `2c71a33a3f4d5c60e77957fb63f01260179fca6c` i backend `3435b8b2b7bc3a0c636bf58b9fd4f8f1ff2560f9`. Frontend je ažuriran sa `git merge --ff-only origin/main` uz očuvane lokalne izmene u `package.json` i `package-lock.json`.

Testiran je jul 2099, RUN_ID `20261221122515`, T1, ZAM (ID_S_KOM 2, ID_KOR 311, ID_USER 1), stavka 1113002 (ID1 91, ID2 2). Početni inventar bio je 6 grupa i 7 stavki. Stavka je imala 5 istorijskih zapisa, poslednji ID 205 i DATIZM 21.12.2026. 13:39:58. Početni OPIS sadržao je `TEST_91_5_B4 item`, `TEST_NAV_SAVE`, `TEST_LOGOUT_SAVE` i `TEST_RAPID_NAV_SAVE`. Istekli ZAM lock je zatečen i ostavljen postojećem toku aplikacije.

| Test | Rezultat | Praktični i SQL nalaz |
|---|---|---|
| A-UI16-01 | **PASS** | Posle povratka iz TOAD-a, drugog Chrome taba i u užem prozoru dugmad su zadržala položaj. Prvi klik na „ОСТАНИ“ zatvorio je dijalog i zadržao draft, stranicu i aktivni lock. Bez uočenog SAVE, RELEASE ili LOGOUT zahteva. OPIS i DATIZM isti, `TEST_UI16_STAY` odsutan, 5 istorijskih zapisa, poslednji ID 205. |
| A-UI16-02 | **PASS** | Stvarno izabrano i potvrđeno odredište bio je mesečni izveštaj. Konkurentni Back posle povratka iz drugog taba očuvao je dijalog, draft i prvi cilj. Prvi klik je dao vidljivi SAVE 200 → RELEASE 204 i prelazak na prvi cilj. Bez uočenog LOGOUT-a ili ponovljenog SAVE-a. `TEST_UI16_SAVE` je upisan uz očuvan prethodni sadržaj. DATIZM 22.12.2026. 13:58:57, istorija 6 zapisa, novi ID 206, ID_OPERACIJE `ecd4600d-573f-422c-b47c-da8bc2c9cee4`, istorijski DATIZM 13:58:57.214328 +01:00. Lock uklonjen. |
| A-UI16-03 | **PASS** | Na 3G, po povratku iz drugog taba, dugme za čuvanje ostalo je vidljivo i privremeno nedostupno, uz kursor precrtanog kruga. Ostale komande zadržale su položaj, dijalog je ostao otvoren i mesec je ostao jul. Klik nije poslao SAVE ni naknadno automatsko čuvanje. Heartbeat 200, „ОСТАНИ“ očuvao draft i uređivanje, mreža vraćena na No throttling. OPIS i DATIZM isti, `TEST_UI16_DISABLED` odsutan, 6 istorijskih zapisa, poslednji ID 206, lock aktivan. |
| A-UI16-04 | **PASS** | Posle Back i povratka iz TOAD-a prvi klik na odbacivanje poslao je vidljivi RELEASE 204. Bez uočenog SAVE-a ili LOGOUT-a. Back je otvorio mesečni izveštaj, Forward pripremu sa podrazumevanim novembrom 2026. Taj izbor perioda je prihvaćen u obimu testa. Dva otkazana GET-a praćena su uspešnim GET 200. OPIS i DATIZM isti, 6 istorijskih zapisa, poslednji ID 206, lock uklonjen. |
| A-UI16-05 | **PASS** | Posle Alt+Tab prvi klik na „ОСТАНИ“ otkazao je odjavu i sačuvao prijavu, draft i uređivanje. U ponovljenom toku prvi klik na čuvanje dao je vidljivi SAVE 200 → RELEASE 204 → LOGOUT 200 i otvorio prijavu portala. Renew_access 200 zabeležen je pre čuvanja i odjave. Posle LOGOUT-a nisu uočeni refresh ni ponavljanje mutacija. `TEST_UI16_LOGOUT` je upisan uz očuvan prethodni sadržaj. DATIZM 22.12.2026. 14:45:15, istorija 7 zapisa, novi ID 301, ID_OPERACIJE `a98f3811-9047-4f40-83a7-63f060b686ae`, istorijski DATIZM 14:45:15.798901 +01:00. Lock uklonjen. |

A-UI16-03 je praktično vizuelno opažanje. Precizne koordinate i DOM disabled atribut pokriveni su ranijom automatizacijom. Network panel prikazuje vidljive zahteve. A29 ograničenje o mogućem transportnom ponavljanju i statički obuhvat A29.4 ostaju merodavni. A36 pokriva zajedničke komponente, transport i buildove, uz otvorenu praktičnu regresiju drugih aplikacija.

Završni nezavisni SELECT za jul potvrdio je PI_DDD 6, PI_DD 7, PI_DDD_HIST 0, PI_DD_HIST 7 i PI_MM_LOCK 0, ukupno **20 redova**. Završni DATIZM je 22.12.2026. 14:45:15. Dva nova istorijska zapisa pripadaju OPIS-u stavke 1113002. Završni OPIS:

```text
TEST_91_5_B4 item
TEST_NAV_SAVE
TEST_LOGOUT_SAVE
TEST_UI16_SAVE
TEST_RAPID_NAV_SAVE
TEST_UI16_LOGOUT
```

Fixture `2099-07 / 20261221122515` je **namerno zadržan** za moguće praktično testiranje E.3.3.B. Pre upotrebe snimiti novo početno stanje i potvrditi pogodnost za odobrene scenarije. Nakon završetka korišćenja izvršiti kontrolisano čišćenje.

Zbirno: poslovne provere 21.12. **21/21 PASS**, 22.12. **5/5 PASS**. Ranije odobrene automatizovane provere: Node i interceptor **70/70 PASS**, Chromium **24/24 PASS**, produkcijski buildovi **5/5 PASS**. Automatizacija nije ponavljana 22.12. U završnoj praktičnoj proveri nisu uočeni novi funkcionalni nedostaci.

R07 pokriva današnji Back/Forward i očuvanje prvog cilja uz konkurentnu Back akciju. PRE-03 ostaje otvoren za višestruko brzo smenjivanje Back/Forward u oba smera, uz proveru indeksa i prvog cilja pri odustajanju i nastavku. R01–R07 ostaju otvoreni. Zatvaranje A odnosi se na verifikovani obim i ne odobrava produkcijsko puštanje. E.3.3.B je sledeća planirana faza i nije započeta. E.3.4 nije započeta. Tačka 91.7 ostaje otvorena.

## E.3.3.B — objedinjena praktična provera sa E.3.4/E.3.5

Koristiti poslovni računar, odobrenu testnu bazu i naloge. Pre upisa potvrditi identitet okruženja i novi početni inventar. Zadržani fixture `2099-07 / 20261221122515` koristiti samo ako se stvarni ključevi, istorija i stanje zaključavanja podudaraju sa odobrenim polazištem. Za čitanje koristiti G/I/H/L iz odeljka 11. Lokalni mock testovi i zaključci o produkcijskom puštanju vode se odvojeno.

| Scenario | Preduslov i koraci | Očekivano, Network i SQL | Procena |
|---|---|---|---|
| Privremeni prekid i oporavak istog identiteta | Odobren PGI nalog, aktivni lock, draft i otvoren dijalog. Kontrolisano usporiti ili prekinuti auth proveru, pokušati pristup tastaturom i povratak kroz istoriju. Vratiti vezu i proveriti prijavu. | Prikaz zaključan, draft zadržan, ista prva namera. Tokom blokade nema novih poslovnih zahteva ili heartbeat-a. Nakon uspešne provere identiteta potvrđuje se lock, a SAVE ostaje eksplicitna akcija. L potvrđuje istog vlasnika, I/H bez promene do eksplicitnog SAVE-a. | 10–12 min |
| Istek i konflikt nakon oporavka | Isti fixture, poznat original i draft. Dok je pristup blokiran sačekati istek. Uz zasebno odobrenje sprovesti kontrolisanu Forms promenu prema odeljku 8. Ponovo potvrditi prijavu i eksplicitno preuzeti lock. | Bez automatskog ACQUIRE-a i SAVE-a. Posle preuzimanja svež GET i poređenje originala. L potvrđuje novo vlasništvo. H pokazuje samo potvrđene upise. | 12–15 min aktivno, plus čekanje lease-a |
| Definitivno odbijanje i izolacija identiteta | Odobreni različiti profili i odvojeni tabovi. Sa draftom potvrditi istek ili drugi stvarni identitet. | Stari prikaz i keš odsutni, prelazak ka prijavi iz zaključanog prikaza, bez starog RELEASE/SAVE pod novim identitetom. I/H bez nenamernih izmena, L sa očekivanim istekom. | 10–12 min |
| Nepoznat ishod i kontrolisani izlazak | Na fixture-u koristiti odobreni interceptor za reprezentativni SAVE i RELEASE, zatim kontrolisani LOGOUT. Tokom oporavka izazvati privremenu auth grešku. | Očuvani kontekst nepoznatog ishoda i prva namera. Provera statusa ne predstavlja potvrdu prethodnog SAVE-a. Network bez aplikativnog replay-a, G/I/H/L odgovaraju stvarnom dostavljanju zahteva. | 15–20 min |
| Integracija portala i ostale aplikacije | Izvršiti posle odobrenja E.3.4/E.3.5. Proveriti PGI rute, portal i stvarnu prijavu/obnovu/odjavu u ostalim aplikacijama. | Funkcionalni izlazak iz PGI, ponašanje deljenih komponenti iz INT-01 i nezavisna kontrola fixture-a. Završno kontrolisano čišćenje ide posle poslednje upotrebe i posebnog odobrenja. | 20–25 min |

Procena je oko **67–84 min aktivnog rada**, uz dodatno čekanje isteka lease-a, prijave i pripreme okruženja. Ponoviti reprezentativne tokove iz tabele. Kompletna matrica 26 praktičnih provera E.3.3.A ostaje prethodni dokaz.

Tokom istog čekanja isteka proveriti da draft ostaje u memoriji posle pet minuta i da ponovno sticanje ostaje blokirano dok drugi ovlašćeni korisnik drži lease iste komisije. U prvom scenariju proveriti i čitač ekrana. U istom prolazu zabeležiti `identityBindingVersion: 1`, preflight sa `X-PGI-Preparation-Identity` i kontrolisano HTTP `409 preparation_identity_mismatch` sa sintetički pogrešnim tuple-om i nalogom koji je ovlašćen za isti period. Koristiti poslovni GET i, samo na odobrenom fixture-u, SAVE bez stvarnih izmena. L/I/H treba da ostanu nepromenjeni za odbijene zahteve. Bez ponavljanja prethodnog ciklusa. Postojeći fixture nije predviđen za dokazivanje ranjivosti stvarnim DML-om.

Pre produkcijskog puštanja zasebno razrešiti R01 i R02 (kasni refresh/logout), verifikovati R03–R05 u ciljnoj HTTPS/proxy konfiguraciji sa podržanim protokolima i stvarnim atributima kolačića, završiti R06 (praktična regresija ostalih TIS aplikacija) i izvršiti PRE-03 za R07. Zadržati ograničenja A29.4 i A36. Ovaj pregled rizika ima zasebnu odluku o prihvatanju.

### Evidencija automatizovane provere E.3.3.B

- **PASS** — Node 79/79, Chromium i interceptor 41/41, produkcijski buildovi 5/5. PGI build ponovljen nakon završnih korekcija. Vite upozorenje o veličini paketa ostaje neblokirajuće.
- **PASS** — tokom završne tehničke provere proširena Chromium i interceptor regresija 53/53. Provereni nepoznat RELEASE i LOGOUT uz auth prekid i odloženi SAVE, ACQUIRE, heartbeat, poslovni GET i auth odgovor. Zaključak ABA testa je reprodukcija ograničenja, pa njegov PASS nije potvrda izolacije u tom slučaju. Node i produkcijski buildovi iz prethodnog ciklusa nisu ponavljani jer u završnoj proveri nije menjan produkcioni kod.
- **Istorijski rezultat pre vezivanja identiteta** — posle dopuna B13, B28 i B31 prošla su 23/23 ciljana Chromium podtesta. Tada su četiri kriterijuma čekala dodatnu proveru.
- **PASS nakon serverskog vezivanja** — Node 80/80, Chromium i interceptor 59/59, produkcijski buildovi svih pet aplikacija i završni PGI build. B01–B40 imaju automatizovanu potvrdu u obimu pojedinačnih redova. ABA test za GET, ACQUIRE i SAVE modeluje povratak na A nakon slanja poslovnog zahteva kao B. Sintetički server odbija svaki nepodudarni zahtev. Chromium potvrđuje karantin i oporavak, odsustvo B sadržaja iz tabele i keša i najviše jedan mutacioni zahtev.
- **Go** — `go build ./...` i `go vet ./...` PASS. Izolovani testovi `repository/oraclerepo` i `internal/testsupport/preparationsave` PASS. `cmd/api`, `models`, `token` i `util` su BLOCKED pri pokretanju od strane Windows Application Control-a. Ponoviti kompletan Go paket na poslovnom računaru sa isključenim Oracle opt-in-om.
- **PASS** — sintetički scenariji kompletne PGI stranice za privremeni prekid, oporavak istog identiteta, promenu korisnika/profila/komisije i gubitak prava, odbijenu obnovu prijave, istek i ponovno sticanje lock-a, konflikt i nepoznat SAVE bez ponavljanja. Regresija E.3.3.A obuhvata i postojeće RELEASE i LOGOUT scenarije.
- **NOT RUN** — stvarni backend, Oracle i objedinjena poslovna verifikacija.

### Matrica B01–B40 (E.3.2, 15.12.2026.)

Node provere identiteta su u `preparationIdentity.test.js`, a Chromium scenariji u `monthlyPreparationNavigation.mjs`. PASS sa ograničenjem važi za navedeni nivo provere. NOT RUN označava da za kompletan kriterijum još nema direktne potvrde.

| ID | Scenario i očekivanje | Pokrivenost i rezultat |
|---|---|---|
| B01 | Mrežna greška zaključava prikaz i čuva draft | PASS — Node `network failure` i Chromium `temporary outage` za zajednički privremeni režim. |
| B02 | Auth 503 zaključava prikaz | PASS — Chromium `temporary outage`. |
| B03 | Access 401 pa refresh 503 čuva draft | PASS — Node `401 and unavailable renewal` i Chromium `temporary outage` za stanje koje klasifikacija aktivira. |
| B04 | Access 401 pa refresh timeout bez preusmerenja | PASS — Node `401 and failed transport` i Chromium `temporary outage`; stvarno čekanje roka nije mereno. |
| B05 | Uspešan refresh posle 401 pokreće svežu proveru | PASS — Node `initial 401 then confirmed`. |
| B06 | Definitivan refresh 401 uklanja kontekst | PASS — Chromium `definitive renewal rejection`. |
| B07 | Nepotpun profil blokira pristup draftu | PASS — Node `incomplete profile` i Chromium zaključani prikaz. |
| B08 | Dugotrajan prekid čuva draft u memoriji | PASS — Chromium pomera klijentsko vreme šest minuta dok je prikaz zaključan. |
| B09 | Draft ostaje posle prekida dužeg od pet minuta | PASS — Chromium sa pomerenim vremenom i simuliranim istekom Oracle lease-a proverava da su draft i original očuvani do eksplicitnog preuzimanja. |
| B10 | Više klikova pokreće jednu proveru | PASS — Chromium `one auth check and reload warning`, jedan HTTP poziv uprkos tri klika. |
| B11 | Tab i Shift+Tab ne ulaze u poslovni sadržaj | PASS — Chromium `temporary outage`. |
| B12 | Pomoćne tehnologije nemaju poslovni sadržaj | PASS — Chromium accessibility stablo i fokus potvrđuju da su auth kontrole dostupne, a poslovne komande odsutne. Stvarni čitač ekrana je NOT RUN. |
| B13 | Otvoren conflict modal postaje nedostupan | PASS — Chromium `re-acquire detects changed originals`, dijalog nestaje pri prekidu i ponovo prikazuje konflikt po oporavku. |
| B14 | Globalne prečice bez mutacije | PASS — Chromium šalje sintetičke modifikovane tastere i pokušava aktivaciju SAVE i završetka izmena dok je prikaz zaključan. Nema poslovnih mutacija. |
| B15 | Isti kompletan identitet dopušta proveru lease-a | PASS — Chromium `temporary outage` i Node `both endpoints confirm`. |
| B16 | Drugi ID_USER uz istu komisiju uklanja draft | PASS — Chromium `change of userId`. |
| B17 | Drugi ID_KOR uz isti ID_USER uklanja draft | PASS — Chromium `change of profileId`. |
| B18 | Druga komisija uz isti ID_KOR uklanja draft | PASS — Chromium `change of commissionId`. |
| B19 | Gubitak PGI role uklanja kontekst | PASS — Chromium `change of roles`. |
| B20 | HTTP 403 uklanja draft i blokira pripremu | PASS — Chromium `change of profileStatus`, Node `profile 403`. API polje `error` i lokalizovani tekst nisu potrebni za klasifikaciju. |
| B21 | HTTP 409 odbacuje nejednoznačan profil | PASS — Chromium `change of profileStatus`, Node `ambiguous profile 409`. Isti statusni ugovor kao B20. |
| B22 | Nedostajući ID_KOR sprečava oporavak | PASS — Node validacija identifikatora i zaključani Chromium prikaz za privremeno stanje. |
| B23 | Dva odgovora sa različitim ID_USER ne otključavaju | PASS — Chromium `mixed central and profile identities`. |
| B24 | Stari query rezultat ne dokazuje identitet | PASS — Chromium `temporary outage` sa ranije učitanim podacima i obaveznom svežom proverom. |
| B25 | Prekid uz aktivan lease blokira nove mutacije | PASS — Chromium `temporary outage`, provera broja zahteva. |
| B26 | Oporavak pre isteka proverava postojeći lock | PASS — Chromium `temporary outage` i Node `heartbeat authentication refusal preserves the same lease`. |
| B27 | Posle isteka eksplicitni reacquire proverava originale | PASS — Chromium `expired lease` i `re-acquire detects changed originals`. |
| B28 | Ako je drugi korisnik stekao lease, draft ostaje blokiran | PASS — Chromium `another lease owner`, sintetički `409 lock_busy` uz očuvan draft i blokiran SAVE. |
| B29 | Promenjeni originali otvaraju konflikt | PASS — Chromium `re-acquire detects changed originals`. |
| B30 | Prekid tokom poslatog SAVE-a čuva nepoznat ishod | PASS — Chromium `unknown SAVE survives auth outage`. |
| B31 | Ranije nepoznat SAVE zadržava operationId i fingerprint | PASS — Chromium `existing unknown SAVE` proverava isti operationId i da nepromenjeni batch ostaje blokiran. Node pokriva računanje fingerprint-a. |
| B32 | Oporavak nepoznatog SAVE-a bez ponavljanja | PASS — Chromium `unknown SAVE survives auth outage`, jedan POST. |
| B33 | Zakasneli SAVE ne menja novu sesiju | PASS — Chromium `late SAVE` i Node `definitive loss blocks SAVE`. |
| B34 | Zakasneli ACQUIRE ne uspostavlja stari lease | PASS — Chromium `delayed POST lock` i Node `late acquire after unmount`. |
| B35 | Zakasneli heartbeat ne vraća staro stanje | PASS — Chromium `delayed PUT heartbeat` i Node `late heartbeat from a finished period`. |
| B36 | Zakasnelo čitanje ne puni keš novog identiteta | PASS — Chromium `delayed GET priprema` nakon otkrivene promene. `bound ABA request` dodatno potvrđuje odbijanje i kada obe odvojene provere stanje vide kao A. |
| B37 | Zakasnela auth provera ne otključava pogrešan profil | PASS — Chromium `previous authentication generation`. |
| B38 | Osvežavanje zaključanog prikaza upozorava zbog drafta | PASS — Chromium `one auth check and reload warning`, browser upozorenje i odsustvo mutacija. |
| B39 | Draft se ne čuva u trajnom skladištu | PASS — Chromium provera localStorage/sessionStorage i statički pregled memorijskog drafta. |
| B40 | Ostali TIS auth tokovi ostaju očuvani | PASS — Chromium A36, Node regresija zajedničkog transporta i 5/5 buildova. Praktična regresija ostaje R06. |

### Istorijski nalaz pre serverskog vezivanja

Ako centralni endpoint vrati A, a endpoint komisije B, tuple se odbija i prikaz ostaje zaključan (B23). Ako oba vrate A, poslovni zahtev koristi kolačić koji browser ima u trenutku slanja. Kod trajne promene naknadna potvrda GET-a odbacuje rezultat. Kod niza A → B → A naknadne provere mogu ponovo videti A. Chromium `ABA probes` pokazuje da sintetički odgovor koji predstavlja B može dospeti u tabelu i keš A. Test pokazuje propust vezivanja odgovora, bez zaključka da je u Oracle okruženju stvarno otkriven poslovni sadržaj. Redovni prikaz mesečnih podataka je zajednički autorizovanim komisijama, dok status zaključavanja i kontekst odgovora zavise od komisije.

Backend pri ACQUIRE/HEARTBEAT određuje profil iz aktuelnog JWT-a i potvrđuje vraćeni odnosno dostavljeni token nad periodom, korisnikom, profilom i komisijom. RELEASE koristi centralnog korisnika iz aktuelnog JWT-a i paket sa periodom i tokenom, uz namerno dozvoljeno oslobađanje posle gubitka PGI prava. SAVE u transakciji ponovo određuje profil, poziva CHECK_LOCK, potvrđuje identitet, period, komisiju i token nad lock zapisom i iz tog profila upisuje autora. Token za lock A zato ne omogućava SAVE pod B. Ograničenje ostaje za ACQUIRE bez prethodnog tokena: ako A-ove provere okruže zahtev poslat kao B, klijent može prihvatiti B-ov token. Ako sledeći SAVE ponovo ode kao B sa tim tokenom i ispravnim pravima i originalima, serverska kontrola ne zna čiji je bio klijentski draft. Ovo je uslovni rizik pogrešnog upisa i autora, bez izvršavanja DML reprodukcije. Heartbeat bez potvrđene podudarnosti ili naknadna detekcija promene mogu zaustaviti tok, ali nisu atomska zaštita od zamene u svakom zahtevu.

Generacija sprečava kasne lokalne primene posle detekcije promene. Ne vezuje HTTP zahtev za očekivani identitet i ne može poništiti već izvršenu serversku mutaciju. Posledice se razlikuju: pogrešan ili zaostao lease utiče na kontinuitet, pogrešno pripisan odgovor na poverljivost i izolaciju keša, a uslovni SAVE sa B-ovim lock-om na integritet i autorstvo.

Učitavanje za editovanje dodatno poredi očekivanu komisiju iz sesije i komisiju u poslovnom odgovoru. Taj uslov može blokirati različite komisije, dok različiti korisnici iste komisije prolaze proveru same oznake komisije. Put do pogrešnog SAVE autora zahteva i da sveže provere i kasnije provere lease-a ne otkriju zamenu. Posebno ga treba tretirati kao uslovnu mogućnost, dok je prolaz sintetičkog GET odgovora u keš neposredno potvrđen.

### Aktuelni ugovor i koordinisano uvođenje

- `GET /mesecni/priprema/komisije` ostaje inicijalni autentifikovani i autorizovani poziv bez zaglavlja. `identityBindingVersion: 1` potvrđuje podršku servera. Poslovni GET, LOV, status lock-a, ACQUIRE, HEARTBEAT, SAVE i RELEASE zahtevaju `X-PGI-Preparation-Identity: ID_USER:ID_KOR:ID_S_KOM` sa tri kanonska pozitivna decimalna broja do `9007199254740991`. Nepotpuno, višestruko ili neispravno zaglavlje daje `400 invalid_request`. Nepodudaranje daje `409 preparation_identity_mismatch`. CORS dozvoljava novo zaglavlje uz postojeće origin vrednosti i credentials.
- Serverski JWT i aktivni profil daju identitet i prava. GET koristi isti profil za proveru i izvršavanje zahteva. ACQUIRE i HEARTBEAT proveravaju profil i u lock transakciji pre procedure. SAVE proverava profil u transakciji pre CHECK_LOCK i koristi ga za autorizaciju i istoriju. RELEASE koristi centralni ID iz JWT-a i poredi ga sa očekivanim ID_USER, a paket proverava period, vlasništvo i token. ID_KOR i ID_S_KOM moraju imati ispravan format u RELEASE zaglavlju, bez poređenja sa trenutno aktivnim profilom. Ovo omogućava vlasniku da oslobodi lock posle gubitka PGI prava i zadržava idempotentnost.
- Stari frontend bez zaglavlja dobija 400 za poslovne rute na novom backendu. Novi frontend na starom backendu zaključava prikaz jer nema verzije ugovora. Ne ostavljati staru, nezaštićenu PGI instancu iza istog load balancera nakon oglašavanja verzije 1. Verzija u inicijalnom odgovoru služi proveri kompatibilnosti. Uvođenje zahteva koordinisanu zamenu svih instanci.
- Dogovoriti prozor uvođenja, završiti postojeće sesije i sačuvati ili odbaciti lokalne izmene u otvorenim tabovima. Pozadinske PGI zahteve zaustaviti tokom zamene. Prvo uvesti novi backend na sve instance i proveriti capability i CORS, zatim objaviti novi PGI frontend i osvežiti otvorene tabove pre nastavka rada. Ako tab nije osvežen, stari poslovni pozivi biće odbijeni. Napušteni lease se oslobađa istekom.
- Ako je potreban povratak, zaustaviti PGI pripremu dok su verzije neusaglašene. Povratak obe verzije u prethodno stanje vraća prethodni ABA rizik, pa PGI priprema ostaje nedostupna do oporavka ispravnog para verzija. Ostale TIS aplikacije koriste svoje postojeće tokove.

Na poslovnom računaru ponoviti izolovanu Go regresiju. Na kućnom računaru Windows Application Control blokirao je izvršne test fajlove za `cmd/api`, `models`, `token` i `util`. Oracle testovi se u ovom koraku preskaču.

```powershell
Set-Location 'D:\go_workspace\ddn_rdc'
Get-ChildItem Env:TIS_ORACLE_TEST_* | Remove-Item
$env:TIS_ORACLE_TEST = '0'
go test ./cmd/api -run 'TestPreparationIdentityBinding|TestPreparationIdentity|TestPiMMPreparation|TestPreparationSaveHTTP|TestPreparationEventTypesHTTP' -count=1
go test ./repository/oraclerepo -run 'TestBoundPreparationLock|TestPreparationSaveTransaction' -count=1
go test ./... -count=1
go build ./...
go vet ./...
git diff --check
```

## Poslovna verifikacija E.3.3.B — 23.12.2026.

Testirane verzije su frontend `9513817` i backend `786ac7c`. Na poslovnom računaru prošli su Go test, build, vet i `git diff --check`, Node 80/80, Chromium i interceptor 59/59 i produkcijski build 5/5. Ranije lokalno blokirani Go paketi time su provereni.

Praktično su potvrđeni oporavak nakon privremenog prekida autentifikacije sa očuvanim lokalnim izmenama, istek i ponovno sticanje zaključavanja, konflikt posle simulirane Forms izmene i izolacija lokalnih izmena pri promeni korisnika. Izvršeni su A–D za nepoznat ishod SAVE i RELEASE, i kontrolisana odjava uz prethodno čuvanje. Portal, DDN i Rad zaštite radili su u testiranom obimu. A → B → A, pomereni klijentski sat i accessibility stablo ostaju dokazi automatizovanih simulacija. Zasebna praktična provera čitačem ekrana i ciljana evidencija stvarnog HTTP 409/CORS nisu prijavljene.

Za jul 2099, RUN_ID `20261221122515`, stavka `1113002`, potvrđeni su novi istorijski slogovi **302, 303, 304 i 305**. Završni inventar istorije ima **11 slogova**, poslednji ID **305**, i **0 lock slogova** za period. Fixture zadržati. Pre sledećeg upisnog testa snimiti novi početni inventar.

| Rizik | Preostala provera |
|---|---|
| R01 | Zakasneli refresh posle odjave, PRE-01. |
| R02 | Zakasneli logout posle nove prijave, PRE-01. |
| R03–R05 | Ciljani HTTPS/reverse proxy, atributi kolačića i fizička ponovna isporuka posle prekida za podržane HTTP protokole, PRE-02. Ograničenje A29.4 ostaje. |
| R06 | Završiti INT-01 u preostalom obimu. Praktična potvrda portala, DDN-a i Rada zaštite dopunjuje A36, uz otvoren REG-02 i preostalu praktičnu matricu. |
| R07 | Izvršiti PRE-03 za brzo smenjivanje Back/Forward i potvrditi prvi cilj i indeks istorije. |

### REG-02 — Šeme

Lokalno je reprodukovano da Vite sa base `/sheme/` preusmeri `/` na `/sheme/`, vrati 404 sa base dijagnostikom za `/sheme?orgId=7` i vrati HTML 200 za `/sheme/?orgId=7`. Portal lokalno otvara koren porta 5104, a u produkciji koristi `/sheme/`. React Router sa sadašnjim basename-om `/sheme` generiše `/sheme?orgId=7` za korensku rutu sa query parametrima. Sa basename-om `/sheme/` isti pregled generiše `/sheme/?orgId=7`. `OrgSelect` koristi `setSearchParams` pri postavljanju podrazumevane ili izabrane organizacije. Posle tog klijentskog prelaza stranica može raditi do F5, kada Vite prvi put dobija zahtev za putanju bez završne kose crte.

Ispravka je ograničena na Šeme. Router koristi `import.meta.env.BASE_URL`, a lokalni Vite dev i preview preusmeravaju tačan `/sheme`, `/sheme/sheme` i `/sheme/sheme/` na `/sheme/` sa 308 uz očuvanje celog query stringa. SPA fallback za nepoznatu putanju unutar aplikacije čuva query i fragment.

| Lokalna provera REG-02 | Dev | Produkcijski build u Vite preview-u |
|---|---|---|
| Ulaz stvarnim linkom portala, podrazumevana organizacija 1 | PASS | PASS |
| Direktni ulaz bez i sa završnom kosom crtom i `orgId=7` | PASS | PASS |
| Duplirani koren i nepoznata ruta, bez gubitka parametara | PASS | PASS |
| F5 i očuvanje organizacije i URL-a | PASS | PASS |
| Izbor 8, Back na 7 i Forward na 8 | PASS | PASS |
| Povratak na portal i odjava, jedan presretnuti POST | PASS | PASS |

Chromium je koristio stvarne lokalne stranice portala i Šema sa sintetičkim API odgovorima. HTTP test je proverio i očuvanje dupliranih ključeva, enkodiranih vrednosti i praznog parametra u `Location`. Produkcijski build Šema je PASS.

Stvarni produkcijski reverse proxy je **NOT RUN**. Lokalni Vite hook se ne izvršava pri serviranju statičkog build-a iza proxy-ja. Na tom sloju treba preusmeriti iste tačne ulazne putanje pre SPA fallback-a uz očuvanje izvornog query stringa, pa proveriti kanonski ulaz, F5, putanje asseta i odsustvo duplog prefiksa. Portal link i zajednička autentifikacija nisu menjani.

### Ciljana praktična provera vizuelnih izmena

1. U svetloj i tamnoj temi proveriti centriranje, ikone, čitljivost i fokus tastature na privremenom i završenom ekranu. Proveriti „Провери пријаву“ i „Иди на пријаву“. Proceniti i čitač ekrana.
2. Uz odobren testni draft otvoriti dijalog nesačuvanih izmena i prebaciti fokus na drugi tab pa nazad. Proveriti neutralno, narandžasto i zeleno dugme, zadržavanje položaja pri proveri lease-a i prvi klik za „Остани“ i „Сачувај и настави“. Izbrojati SAVE i RELEASE u Network panelu.
3. Na odobrenom fixture-u i uz postojeći kontrolisani interceptor proveriti nove nazive i objašnjenja u dijalogu nepoznatog SAVE ishoda, kontrast upozorenja i dugmad za nepotvrđen RELEASE. Osvežavanje treba da zadrži lokalne izmene, a nastavak rada da ne ponovi prethodni SAVE. Uporediti I/H/L sa početnim stanjem. Fixture zadržati posle provere.
4. Na stvarnom ciljnom reverse proxy-ju ponoviti REG-02 za ulaz preko portala, izbor organizacije i F5, direktne URL-ove sa i bez završne kose crte, duplirani koren i očuvanje `orgId` i dodatnih parametara.

Procena za vizuelne korake 1–3 je 15–25 minuta aktivnog rada. Ovaj prolaz ne ponavlja završeni praktični ciklus, a 91.7 ostaje formalno otvorena.

Lokalne provere novih vizuelnih izmena su PASS. Node 80/80, Chromium i interceptor 59/59 i produkcijski build 5/5. Testovi UI-16 potvrdili su nepromenjene koordinate tokom ponovne provere lease-a i prvi klik za ostanak i čuvanje. Chromium je proverio boje i ivice dugmadi u obe teme, novi tekst akcija i povezana objašnjenja, centriran panel, ikonu i veličinu dugmeta tokom blokade. Vite je prijavio poznato neblokirajuće upozorenje o veličini paketa.

## Poslovna verifikacija 24.12.2026.

Na poslovnom računaru, frontend 0c6d68f i backend c95f3fd kao polazište za završne korekcije. EMSDB19CTEST. Kompletna Go regresija, ciljani HTTP i repository testovi, build i vet PASS. Node 80/80 PASS, Chromium i interceptor 61/61 PASS nakon zaustavljanja ranije pokrenutih dev servera. Produkcijski buildovi pet aplikacija PASS. Posle promene redosleda polja istorije PGI build i praktična vizuelna provera PASS. Oracle read-only precheck PASS.

- REG-02 Šeme: portal, F5, Back/Forward i promena organizacije PASS; stvarni produkcijski reverse proxy još nije proveren.
- Istorija događaja i stavki T1–T4, grupisanje prema ID_OPERACIJE, pregled istorije drugih komisija PASS. Korisnik Miloš (DV, ID_USER=4, ID_KOR=10, ID_S_KOM=4) pregledao je izmene korisnika Tijana iz ZAM komisije.
- Očuvanje lokalnih izmena, selekcije i zaključavanja pri istoriji PASS. CLOB preko 4000 karaktera sa ćirilicom i razlikovanje NULL i jednog razmaka PASS.
- Prvi klik po povratku fokusa, privremeni gubitak prijave i automatski oporavak sa draftom, promena identiteta uz uklanjanje prethodnih lokalnih izmena PASS.
- Istek, ponovno preuzimanje i oslobađanje zaključavanja PASS.
- Interceptor A: intercepted=1, forwarded=0, interception=off PASS. Osvežavanje kod nepotvrđenog SAVE ishoda čuva lokalnu izmenu bez ponovnog slanja zahteva PASS.
- Paginacija preko 20 operacija i odbacivanje zakasnelih odgovora potvrđeni su automatizovano. Nisu praktično provereni na stvarnom fixture-u.

Jul 2099, RUN_ID 20261221122515: PI_DD_HIST 13, PI_DDD_HIST 3, aktivna zaključavanja 0. Ovaj podatak ne potvrđuje odsustvo fizičkih isteklih lock slogova. Fixture ostaje sačuvan. Prethodni inventari predstavljaju istorijske preseke.

### Završni obuhvat A

Kompaktne komande, redizajn dijaloga konflikta/nepoznatog SAVE ishoda i uputstvo 1.0 kandidat u zasebnoj kartici. Završne korekcije zahtevaju poslovnu potvrdu obe teme, manje rezolucije, skrolovanja dugih vrednosti i stalno vidljivih komandi, stabilnosti prvog klika, očuvanja drafta/lock-a pri otvaranju uputstva i produkcijskog base path-a. Preuzimanje/štampa PDF-a i povratak na formu proveriti tokom aktivnih izmena. Autentične ilustracije i službeni nazivi komisija još se čekaju. Originalno lokalno uputstvo je sačuvano. Faze 91.7 i 91.8 ostaju formalno otvorene. R01–R07 i PRE-01–PRE-03 ostaju otvoreni.

### Lokalne provere završnih korekcija A

Node 80/80 PASS. Chromium i interceptor 61/61 PASS, uključujući UI-16, navigaciju i istoriju. Dodatno ponovljen ciljani Chromium test sa stvarnim otvaranjem uputstva u novom tabu, očuvanjem lokalne vrednosti i broja SAVE zahteva, dimenzijama akcija 33 px i footerom konflikta u svetloj temi 1280 px i tamnoj 800 px: PASS. Produkcijski build svih pet aplikacija PASS uz poznata Vite upozorenja o veličini većih paketa. Stvarni Vite preview HTML i PDF na /pogonski-izvestaj/monthly-preparation-guide/ PASS; public i build kopije imaju identične SHA-256 vrednosti. PDF generisan lokalno u Chromium-u, 15 stranica, finalna vizuelna kontrola štampe predstoji. HTML tema prati browser/OS prefers-color-scheme. Uputstvo sadrži samo demonstracioni materijal i statički je Vite resurs. Konačna provera izgleda i ponašanja u poslovnom okruženju predstoji.

Git diff --check PASS uz LF/CRLF upozorenja. Go izvor nije menjan, pa Go regresija nije ponavljana u ovoj iteraciji. Nijedan Oracle upit, DDL, DML ili cleanup nije izvršen.

### Završna praktična kontrola A (poslovni računar)

1. P1: proveriti preuzete SHA i zadržani julski fixture samo read-only precheck-om. Nema ponavljanja ranijih upisnih scenarija bez odobrenja.
2. P1: u režimu pregleda i aktivnog editovanja otvoriti Uputstvo i proveriti zaseban tab, ostanak perioda/tačke/selekcije/drafta i lock status. Preuzeti PDF, otvoriti štampu i otkazati. Po povratku proveriti prikaz stanja lease-a; nema dodatnih SAVE/RELEASE zahteva.
3. P1: na odobrenom namenskom fixture-u, ako je posebno odobrena mutacija, proveriti prvi klik SAVE i konflikt/nepoznat ishod. Proveriti da su ponovljeni SAVE blokirani i da refresh čuva lokalni rad. Interceptor koristiti sa postojećim zaštitama. Bez odobrenja mutacija koristiti lokalnu sintetičku regresiju.
4. P2: proveriti dostupnost istorije u T1–T4, tabove, pun CLOB i očuvanje selekcije/drafta. Paginacija preko 20 i kasni odgovor su već automatizovano potvrđeni; ne praviti dodatnu istoriju radi ove vizuelne provere.
5. P3: proveriti svih sedam glavnih komandi, boje, fokus i disabled stanje, 1280 px i 800 px u obe teme. Konfliktni dijalog i nepoznati SAVE ishod: komande vidljive pri dnu za duge tekstove, skroluje sadržaj, pune vrednosti čitljive, neutralno zatvaranje. Proveriti A4/PDF, zameniti označene ilustracije autentičnim odobrenim snimcima i potvrditi službene nazive komisija.
6. P1: potvrditi da je broj aktivnih zaključavanja očekivan; zasebno evidentirati fizičke istekle slogove. Sačuvati fixture. Posle poslovnog prihvatanja formalno zatvoriti 91.7/91.8 i konačnu verziju uputstva. Za produkciju koristiti zaseban runbook.

Završni pregled 24.12: svih 15 renderovanih A4 stranica vizuelno pregledano, numeracija 1/15–15/15 potvrđena. Direktne putanje HTML/PDF u lokalnom dev i preview režimu dostupne bez prijave (HTTP 200). Proveriti stvarni reverse proxy; zadržati demonstracione podatke i pre uključivanja bilo kakvog poverljivog sadržaja obezbediti serversku zaštitu direktnih putanja.

## Poslovna verifikacija 25.12.2026.

Na poslovnom računaru, frontend f1d87bf i backend 6088a9f, EMSDB19CTEST: Go test/build/vet PASS, Node 80/80 PASS, Chromium/interceptor 61/61 PASS, svih pet produkcijskih buildova i Git diff provere PASS. Usaglašene dimenzije, boje i ikone komandi, dijalozi u obe teme i stalno vidljive akcije odobreni su. Prvi klik nakon povratka fokusa, otvaranje uputstva u novoj kartici, PDF/print preview i očuvanje lokalne izmene TEST_UI_GUIDE, selekcije i lock-a po povratku PASS.

Julski fixture 2099-07, RUN_ID 20261221122515: PI_DD_HIST 19, PI_DDD_HIST 9, ukupno lock slogova 0, aktivno 0. Dodatna istorija nastala je tokom demonstracije korisniku. Fixture ostaje sačuvan. Ne pokretati mutirajuće testove nad postojećim izmenjenim fixture-om niti cleanup bez odobrenja.

91.7 je praktično verifikovana i korisnički odobrena. 91.8 ostaje otvorena do završne korisničke potvrde prikaza naziva vrste događaja. R01–R07, PRE-01–PRE-03 i produkcijski proxy ostaju evidentirani. Uputstvo 1.0 odobreno za upotrebu; S_KOM oznake UP, ZAM, VN, DV, TSU, TK, ..., AUT potvrđene, bez izmišljanja punih naziva. Zadržati demonstracione ilustracije i anonimnu dostupnost statičkog uputstva; pre poverljivog sadržaja uvesti zaštitu.

Nove korekcije: istorija vrste događaja vraća opcioni naziv uz originalni decimalni ID za obe vrednosti, bez STATUS filtera; nepoznat/višeznačan ID ostaje vidljiv, null/razmak ne menjaju semantiku. Oracle potvrda jedinstvenosti ID/ID_S_TIPD i privilegije predstoji. Novi fixture DATIZV u ponoć; postojeći julski manifest zadržava pun originalni ključ. SQL i Go helper su usaglašeni za konkretni zadržani run ID. Nema Oracle mutacija.

Mesečni izveštaj po komisijama je poseban obavezan predprodukcijski obuhvat. Uveden opcioni komisija parametar 0–8 na četiri postojeće list GET rute, zadržan postojeći podrazumevani izbor. React izbor prosleđuje komisiju glavnoj listi, detaljima i PDF-u, sa odvojenim query ključevima. PDF projekcija za ZAM/VN/DV koristi korekcije vrste sa fallback-om i zaseban drugi red trajanja za VN/DV. Mesečni period obuhvata i ceo poslednji dan. Ekranski prikaz korekcija i zbirni proračuni, kao i praktična potvrda PDF ugovora, čekaju stvarne DDL definicije PI_MM_V/PI_T4_MM_V i PI_TRAJANJE. Ne izvoditi proizvoljno povezivanje stavki preko ID2 ili vremena. SQL inventar dopunjen. Zbirni pregled izmena planira se zasebno.

### Završna poslovna kontrola novih korekcija

1. Sačuvati postojeći fixture 2099-07 i inventar 19/9/0; read-only provera istorije. Otvoriti izmenu vrste događaja za ZAM/VN/DV; proveriti puni par naziva, neaktivnu šifru, NULL, razmak i fallback ID ako postoje odgovarajući zapisi. Ne menjati podatke radi pronalaska scenarija.
2. Proveriti odobreno uputstvo (1.0, svih osam oznaka, 15 numerisanih stranica); otvaranje i štampa uz aktivni draft.
3. Pribaviti read-only Oracle metapodatke i potpune definicije iz produkcionog inventory.sql, uključujući PI_MM_V i PI_T4_MM_V, PI_TRAJANJE i S_VRPD. Bez DDL/DML.
4. Nakon dopune ekranskih korekcija i zbirnih proračuna uporediti broj, detalje, tip, originalno/korigovano trajanje, 00:00 i izostavljanje napomena za svaku komisiju i T1–T4. Proveriti PDF i datum poslednjeg dana, podatke sa više stavki, T3 trajanje DD:HH i dnevne regresije. Ne koristiti stvarne istorijske redove za upis.
5. Novi midnight fixture pripremati tek uz posebno odobrenje i slobodan namenski period. Postojeći julski run zadržava svoj stari puni ključ. Ne ponavljati mutirajuće testove nad njim.

### Lokalne provere 25.12.2026.

- Node 81/81 PASS; kompletni Chromium/interceptor 62/62 PASS (uključujući novu selekciju komisije i razrešen naziv vrste uz fallback ID). Jedan raniji kompletan Chromium ciklus nije prošao novi klik kroz dashboard; test je stabilizovan korišćenjem postojećeg mehanizma aktivacije linka, ponovljena kompletna regresija PASS.
- Produkcijski build svih pet aplikacija PASS nakon uputstva i istorije; završni PGI build nakon komisijske selekcije PASS. Poznata upozorenja o veličini paketa ostaju neblokirajuća.
- Uputstvo 1.0 renderovano i svih 15 stranica pregledano, numeracija i ćirilica PASS. Šest demonstracionih ilustracija identično izvorima. Dev i production preview direktni URL-ovi HTML/PDF PASS; public i build kopije identične.
- Go kompletna regresija sa TIS_ORACLE_TEST=0: cmd/api, repository/oraclerepo, internal/testsupport/preparationsave, models i token PASS, util BLOCKED (Windows Application Control); go build i vet PASS. Dodatni ciljani repository test PASS, sintetički test PDF renderovanja BLOCKED (Windows Application Control), vet PASS. Nije menjana sigurnosna politika. Ponoviti kompletan Go test i PDF test na poslovnom računaru.
- Git diff --check oba repozitorijuma PASS uz poznata LF/CRLF upozorenja. Originalno uputstvo untracked, SHA-256 4F3F461C5450B67C09620B982C66242037C13685B344E5CA1A025CC22A6DDAC8.
- Oracle operacije, mutirajući testovi, fixture cleanup, commit i push nisu izvršeni. Ekranska korekcija vrste/trajanja i zbirni proračuni ostaju otvoreni do dostavljanja stvarnih Oracle definicija; ne puštati delimičan mesečni izveštaj u produkciju.

## Završna regresija na poslovnom računaru — 28.12.2026.

Na main verzijama backend `a87894c96cb7ef7d963ec50da4a39cf8b99f14e7` i frontend `1eafb0478492614bb3a03f1e49a9cbdede714565` korisnik je potvrdio završnu regresiju: Go testovi svih paketa, uključujući prethodno blokirane WAC pakete cmd/api, repository/oraclerepo i util, go build, go vet i git diff --check — PASS. TIS_ORACLE_TEST=0. Frontend Node 88/88, interceptor 8/8, browser 53/53 (ukupno 61/61 Chromium/interceptor), production build 5/5 — PASS. Ovo su dostavljeni rezultati poslovnog računara; prethodni lokalni BLOCKED nalazi ostaju istorijska evidencija.

PGI PDF Šema praktično ostaje NOT RUN zbog nedostupne mrežne lokacije; ruta, handler i frontend URL statički su potvrđeni kao nepromenjeni. Praktična provera naloga bez PGI role i produkcionog reverse proxy-ja ostaje otvorena, kao i ostali dokumentovani pretprodukcijski rizici. Faze 91.7 i 91.8 zadržavaju status završene. Komisijski izveštaj je i dalje zaseban razvojni obuhvat. Zadržani fixture nije predmet ove regresije niti čišćenja.
