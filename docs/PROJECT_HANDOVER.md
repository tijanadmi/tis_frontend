# PGI mesečna priprema — predaja projekta

Stanje 30.12.2026. — mesečni izveštaji po komisijama i vizuelno ujednačavanje PGI praktično prihvaćeni, završna regresija razvojnih grana PASS. Korisnik je odobrio lokalnu integraciju i potvrdio ručni deployment; main push i Oracle produkciona migracija čekaju zasebna odobrenja. Važeće stanje i redosled su u završnom odeljku ovog dokumenta. Raniji odeljci čuvaju istoriju prethodnih faza i verifikacija.

## Istorijsko polazište — 25.12.2026.

- Frontend `tis_frontend` i backend `ddn_rdc` koriste granu `main`. Poslednja poslovna verifikacija je 24.12.2026. Polazište završnih korekcija je frontend `0c6d68f` i backend `c95f3fd`.
- Poslovni workspace je `D:\react_workspace\tis_frontend` i `D:\go_workspace\ddn_rdc`. Kućni workspace je pod `E:\Tijana`.
- Polazište pre istorije je frontend `f30180baee50fb3c34f7a1f52b8ec12dc5b29acf` i backend `6603fb3bb2b987fa83b0f96d5b14f4eb848d26ea`. Izmene 91.8.B/C odobrene su za objavu na `origin/main` radi poslovne verifikacije. Pre nastavka proveriti lokalni status i usklađenost oba repozitorijuma sa udaljenom granom. Korisničko uputstvo sačuvati van commita.

## Realizovane faze

| Faza | Status |
|---|---|
| 91.3 i 91.6 | Završeni backend čitanja i read-only React forma T1–T4. |
| 91.4 | Završeno backend zaključavanje za mesec i komisiju, uz lease od pet minuta i heartbeat od 30 sekundi. |
| 91.5 | Završeni backend SAVE, optimistička kontrola originala, transakcioni upis istorije i LOV. |
| 91.7.B–E.1, F i G.3 | Realizovani editovanje, oporavak sesije, nepoznati ishodi, konflikti i vizuelne korekcije. G.3 praktično verifikovan. |
| E.3.3.A | Kontrolisana navigacija i odjava, formalno zatvorena 22.12.2026. |
| E.3.3.B | Implementirano i praktično provereno u prijavljenom obimu 23.12.2026. Ostaju zasebno prihvatanje rezultata i otvorene pretprodukcijske provere. |

PGI poslovne rute zahtevaju `X-PGI-Preparation-Identity`. Inicijalni poziv komisija oglašava `identityBindingVersion: 1`. Pri nepodudaranju aplikacija sklanja poslovni prikaz i proverava identitet. Lokalni draft i token zaključavanja drže se u memoriji. SAVE ima transakcionu proveru profila i originalnih vrednosti. Mutacije se ne ponavljaju automatski.

## Istorijski rezultati 23.12.2026.

Go test/build/vet i Git diff check PASS, Node 80/80, Chromium i interceptor 59/59, pet produkcijskih buildova PASS. Potvrđeni su auth oporavak sa draftom, istek i ponovno sticanje lease-a, Forms konflikt, promena korisnika, A–D za nepoznati SAVE/RELEASE i odjava uz čuvanje. Portal, DDN i Rad zaštite provereni su u prijavljenom obimu. Matrica B01–B40 opisuje zasebne automatizovane dokaze, uključujući ABA i proveru accessibility stabla.

Posle lokalnih vizuelnih izmena ponovo su prošli Node 80/80, Chromium i interceptor 59/59 i produkcijski buildovi 5/5. UI-16 automatizacija potvrđuje stabilne koordinate i prvi klik tokom ponovne provere lease-a. Praktičan pregled novog izgleda je planiran u vodiču.

Zadržani Oracle testni fixture je **jul 2099, RUN_ID `20261221122515`**. Stavka `1113002` ima četiri nova istorijska zapisa 302–305. Završni inventar ima 11 istorijskih slogova, poslednji ID 305 i 0 lock slogova. Pre sledeće upotrebe proveriti početni inventar. Čišćenje zahteva zasebno odobrenje.

## Otvorene stavke i redosled

1. Sprovesti kratku praktičnu regresiju objavljenih vizuelnih izmena u obe teme, sa prvim klikom UI-16, tastaturom i čitačem ekrana.
2. Sačuvati evidenciju stvarnog CORS preflight-a i odbijanja neusaglašenog identiteta na usklađenom paru verzija. U produkciji uvesti sve backend instance sa novim ugovorom pre frontenda dok je PGI saobraćaj pauziran.
3. REG-02 za Šeme je objavljen u commitu `7945ec8` i lokalno potvrđen u dev i build preview režimu. Šeme koriste basename iz Vite BASE_URL. Lokalni Vite normalizuje ulazne putanje i duplirani koren uz očuvanje query stringa. Pre produkcijskog puštanja proveriti kanonizaciju i SPA fallback na stvarnom reverse proxy-ju.
4. R01–R07 i PRE-01–PRE-03 ostaju otvoreni. Potrebne su provere zakasnelog refresh/logout odgovora, ciljanog HTTPS/proxy okruženja i ponovne transportne isporuke, preostala praktična regresija drugih aplikacija i brzo Back/Forward ponašanje. Zadržati A29.4 i A36.
5. E.3.4, E.3.5, 91.7 i 91.8 ostaju formalno otvorene. 91.8.A je odobrena, a 91.8.B/C prihvaćene su u dostavljenom obimu. Prethodno planirana poslovna verifikacija je izvršena 24.12.2026. prema [redosledu provera 91.8](MONTHLY_PREPARATION_HISTORY_PLAN.md#praktična-provera-na-poslovnom-računaru). Node 80/80, Chromium i interceptor 61/61, buildovi 5/5, Go build, vet i Git provere su prošli. Go HTTP test je kompajliran, a Windows Application Control je u završnoj kompletnoj regresiji blokirao `cmd/api`, `models`, `token` i `util`. Repository i test support su prošli. Faza 91.9 nije započeta.

## Dokumentacija

- [Korisničko uputstvo 1.0 — odobreno za upotrebu](MONTHLY_PREPARATION_USER_GUIDE_DRAFT.md) sadrži šest lokalnih ilustracija sa demonstracionim podacima. Pre konačnog odobrenja praktično proveriti korake i nazive komandi, potvrditi službene nazive svih osam komisija i oznaku sedme, dopuniti označena mesta autentičnim snimcima i proveriti štampu i PDF. Izvorni lokalni nacrt ostaje sačuvan van commita.
- [Vodič, matrica i praktična regresija](MONTHLY_PREPARATION_FRONTEND_TEST_GUIDE.md)
- [Plan editovanja i pretprodukcijske odluke](MONTHLY_PREPARATION_EDITING_PLAN.md)
- [Frontend kontekst i pokretanje aplikacija](FRONTEND_CONTEXT.md)
- [Backend napredak i rezultati](../../../go_workspace/ddn_rdc/docs/MONTHLY_REPORT_PROGRESS.md)
- [Backend specifikacija mesečne pripreme](../../../go_workspace/ddn_rdc/docs/MONTHLY_REPORT_SPECIFICATION.md)
- [Specifikacija autorizacije i vezivanja identiteta](../../../go_workspace/ddn_rdc/docs/AUTHORIZATION_SPECIFICATION.md)
- [Runbook za Oracle testne fixture-e](../../../go_workspace/ddn_rdc/docs/oracle/monthly-preparation-save/README.md)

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

### Produkcijska priprema B

Radne Oracle skripte, nezavisan statički pregled, inventar i runbook nalaze se u backend docs/oracle/monthly-preparation-production. Skripte ostaju blokirane do potvrde identiteta i odobrenja. Nedostaju stvarne potpune definicije view-ova, paketa i zavisnosti, efektivna prava i plan kapaciteta/oporavka. Nema izvršenog Oracle DDL/DML.

### Lokalne provere završnih korekcija A

Node 80/80 PASS. Chromium i interceptor 61/61 PASS, uključujući UI-16, navigaciju i istoriju. Dodatno ponovljen ciljani Chromium test sa stvarnim otvaranjem uputstva u novom tabu, očuvanjem lokalne vrednosti i broja SAVE zahteva, dimenzijama akcija 33 px i footerom konflikta u svetloj temi 1280 px i tamnoj 800 px: PASS. Produkcijski build svih pet aplikacija PASS uz poznata Vite upozorenja o veličini većih paketa. Stvarni Vite preview HTML i PDF na /pogonski-izvestaj/monthly-preparation-guide/ PASS; public i build kopije imaju identične SHA-256 vrednosti. PDF generisan lokalno u Chromium-u, 15 stranica, finalna vizuelna kontrola štampe predstoji. HTML tema prati browser/OS prefers-color-scheme. Uputstvo sadrži samo demonstracioni materijal i statički je Vite resurs. Konačna provera izgleda i ponašanja u poslovnom okruženju predstoji.

Git diff --check PASS uz LF/CRLF upozorenja. Go izvor nije menjan, pa Go regresija nije ponavljana u ovoj iteraciji. Nijedan Oracle upit, DDL, DML ili cleanup nije izvršen.

### Završna kontrola pred commit 24.12.2026.

Ghostscript render svih 15 A4 stranica PDF-a vizuelno pregledan, prelom, ćirilica, matrice i ilustracije čitljivi. Dopunjena numeracija 1/15–15/15 i ponovo pregledane sve stranice. Šest slika u HTML-u identično je odobrenim demonstracionim PNG izvorima. U tekstu i ilustracijama nisu pronađeni neodobreni lični/poslovni podaci, kredencijali ili tokeni. Javne statičke putanje /pogonski-izvestaj/monthly-preparation-guide/index.html i /pogonski-izvestaj/monthly-preparation-guide/guide.pdf vraćaju HTTP 200 bez prijave, cookie-ja i Authorization zaglavlja u lokalnom Vite dev i produkcijskom preview režimu; sadržaj odgovara public fajlovima. Stvarni reverse proxy još nije proveren. Zadržati isključivo demonstracione podatke; pre eventualnog uključivanja poverljivog sadržaja obavezno uvesti odgovarajuću serversku/proxy zaštitu i proveriti direktan pristup. PGI build nakon numeracije PASS. Originalno uputstvo ostaje untracked i SHA-256 neizmenjen. PDF je kandidat 1.0, potvrda službenih naziva i autentičnih odobrenih ilustracija i dalje predstoji.

## Poslovna verifikacija 25.12.2026.

Na poslovnom računaru, frontend f1d87bf i backend 6088a9f, EMSDB19CTEST: Go test/build/vet PASS, Node 80/80 PASS, Chromium/interceptor 61/61 PASS, svih pet produkcijskih buildova i Git diff provere PASS. Usaglašene dimenzije, boje i ikone komandi, dijalozi u obe teme i stalno vidljive akcije odobreni su. Prvi klik nakon povratka fokusa, otvaranje uputstva u novoj kartici, PDF/print preview i očuvanje lokalne izmene TEST_UI_GUIDE, selekcije i lock-a po povratku PASS.

Julski fixture 2099-07, RUN_ID 20261221122515: PI_DD_HIST 19, PI_DDD_HIST 9, ukupno lock slogova 0, aktivno 0. Dodatna istorija nastala je tokom demonstracije korisniku. Fixture ostaje sačuvan. Ne pokretati mutirajuće testove nad postojećim izmenjenim fixture-om niti cleanup bez odobrenja.

91.7 je praktično verifikovana i korisnički odobrena. 91.8 ostaje otvorena do završne korisničke potvrde prikaza naziva vrste događaja. R01–R07, PRE-01–PRE-03 i produkcijski proxy ostaju evidentirani. Uputstvo 1.0 odobreno za upotrebu; S_KOM oznake UP, ZAM, VN, DV, TSU, TK, ..., AUT potvrđene, bez izmišljanja punih naziva. Zadržati demonstracione ilustracije i anonimnu dostupnost statičkog uputstva; pre poverljivog sadržaja uvesti zaštitu.

Nove korekcije: istorija vrste događaja vraća opcioni naziv uz originalni decimalni ID za obe vrednosti, bez STATUS filtera; nepoznat/višeznačan ID ostaje vidljiv, null/razmak ne menjaju semantiku. Oracle potvrda jedinstvenosti ID/ID_S_TIPD i privilegije predstoji. Novi fixture DATIZV u ponoć; postojeći julski manifest zadržava pun originalni ključ. SQL i Go helper su usaglašeni za konkretni zadržani run ID. Nema Oracle mutacija.

Mesečni izveštaj po komisijama je poseban obavezan predprodukcijski obuhvat. Uveden opcioni komisija parametar 0–8 na četiri postojeće list GET rute, zadržan postojeći podrazumevani izbor. React izbor prosleđuje komisiju glavnoj listi, detaljima i PDF-u, sa odvojenim query ključevima. PDF projekcija za ZAM/VN/DV koristi korekcije vrste sa fallback-om i zaseban drugi red trajanja za VN/DV. Mesečni period obuhvata i ceo poslednji dan. Ekranski prikaz korekcija i zbirni proračuni, kao i praktična potvrda PDF ugovora, čekaju stvarne DDL definicije PI_MM_V/PI_T4_MM_V i PI_TRAJANJE. Ne izvoditi proizvoljno povezivanje stavki preko ID2 ili vremena. SQL inventar dopunjen. Zbirni pregled izmena planira se zasebno.

### Lokalne provere 25.12.2026.

- Node 81/81 PASS; kompletni Chromium/interceptor 62/62 PASS (uključujući novu selekciju komisije i razrešen naziv vrste uz fallback ID). Jedan raniji kompletan Chromium ciklus nije prošao novi klik kroz dashboard; test je stabilizovan korišćenjem postojećeg mehanizma aktivacije linka, ponovljena kompletna regresija PASS.
- Produkcijski build svih pet aplikacija PASS nakon uputstva i istorije; završni PGI build nakon komisijske selekcije PASS. Poznata upozorenja o veličini paketa ostaju neblokirajuća.
- Uputstvo 1.0 renderovano i svih 15 stranica pregledano, numeracija i ćirilica PASS. Šest demonstracionih ilustracija identično izvorima. Dev i production preview direktni URL-ovi HTML/PDF PASS; public i build kopije identične.
- Go kompletna regresija sa TIS_ORACLE_TEST=0: cmd/api, repository/oraclerepo, internal/testsupport/preparationsave, models i token PASS, util BLOCKED (Windows Application Control); go build i vet PASS. Dodatni ciljani repository test PASS, sintetički test PDF renderovanja BLOCKED (Windows Application Control), vet PASS. Nije menjana sigurnosna politika. Ponoviti kompletan Go test i PDF test na poslovnom računaru.
- Git diff --check oba repozitorijuma PASS uz poznata LF/CRLF upozorenja. Originalno uputstvo untracked, SHA-256 4F3F461C5450B67C09620B982C66242037C13685B344E5CA1A025CC22A6DDAC8.
- Oracle operacije, mutirajući testovi, fixture cleanup, commit i push nisu izvršeni. Ekranska korekcija vrste/trajanja i zbirni proračuni ostaju otvoreni do dostavljanja stvarnih Oracle definicija; ne puštati delimičan mesečni izveštaj u produkciju.
## Poslovna verifikacija istorije 28.12.2026.

Korisnik je potvrdio uspešnu praktičnu verifikaciju faze 91.8, uključujući prikaz poslovnog naziva vrste događaja „Uključeno“ umesto numeričkog ID-a 2. Prethodno otvorena praktična potvrda razrešavanja naziva je PASS. Evidencija je zasnovana na dostavljenoj potvrdi, bez dodatnog pristupa Oracle bazi. Raniji automatizovani i praktični rezultati ostaju istorijska evidencija. Nepotvrđeni pretprodukcijski rizici ostaju otvoreni.

Korisničko uputstvo 1.0, status „Одобрено за употребу“, revizija 28.12.2026: uklonjene radne napomene i rezervisana mesta, zadržano šest postojećih demonstracionih ilustracija sa uzastopnim poslovnim naslovima 1–6. Markdown i HTML/PDF usaglašeni, svih 15 A4 PDF stranica renderovano i vizuelno pregledano, uključujući tabele, ćirilicu, ilustracije i numeraciju. Originalni lokalni nacrt ostaje neizmenjen i untracked. Nema promena aplikativne funkcionalnosti, razvojnih grana ili fixture-a.

Na osnovu korisničkog odobrenja, faze **91.7 – editovanje mesečne pripreme** i **91.8 – pregled istorije izmena** formalno su završene 28.12.2026. u odobrenom obimu. Preostale pretprodukcijske provere, PDF autorizacija i mesečni izveštaj po komisijama ostaju zasebne aktivnosti. Zadržani testni fixture ostaje sačuvan.

## Lokalni merge PDF autorizacije — 28.12.2026.

Korisnik je na poslovnom računaru potvrdio praktični pristup mesečnom PGI PDF-u i poslovno pravilo da prijavljeni PGI korisnik sme direktnim URL-om otvoriti izveštaj u drugoj kartici istog browsera. Odobren je lokalni merge backend fix grane f61221dec6bd37e59b7370c9b0829404a58295cf i frontend fix grane 868b4e03b8cdece8d824de60689017bb8afc1e56 u main. Direktan pristup koristi važeći Access JWT i aktuelnu centralnu PGI rolu. PGI aplikativni PDF transport nastavlja vezivanje identiteta, a server proverava svako prosleđeno zaglavlje; odsustvo zaglavlja dopušteno je pri direktnom pristupu. Izabrana komisija nije ograničena komisijskim profilom korisnika. Nema zahteva za pravo izmene ili lock.

PDF Šema — NOT RUN u praktičnoj proveri zbog nedostupne mrežne lokacije. Statičko poređenje main i fix grana potvrđuje identičnu registraciju GET /getshemepdf/:id, handler getShemaPDF u cmd/api/shema_handlers.go i frontend href u apps/sheme/src/features/jsdsSheme/ShemaList.jsx. Praktična provera korisnika bez PGI role i produkcionog reverse proxy-ja (uključujući no-store i direktan pristup) ostaje otvorena. Ne pripisivati tim scenarijima PASS iz izolovanih testova. Ostali raniji nalazi i pretprodukcijska ograničenja ostaju evidentirani.

Završeno uputstvo 1.0 i zatvaranje faza 91.7/91.8 iz kasnijih main commitova sačuvani su. Grana feature/pgi-monthly-report-commission ostaje nezavisna. Oracle podaci, fixture i razvojne grane nisu menjani. Lokalni merge čeka odobrenje push-a.

Regresija spojenog main-a bez Oracle opt-in-a: Node 88/88 PASS, Chromium/interceptor 61/61 PASS, produkcijski build svih pet aplikacija 5/5 PASS (poznata Vite upozorenja o veličini paketa). Go paketi internal/testsupport/preparationsave, models i token PASS; cmd/api, repository/oraclerepo i util kompajlirani, izvršavanje BLOCKED Windows Application Control. Go build i vet PASS. Git diff --check PASS uz LF/CRLF upozorenja. Nije menjana bezbednosna politika. Nezavisno poređenje potvrdilo je da je izvršni kod PDF korekcije identičan fix grani, a komisijske izmene odsutne. PDF uputstvo u public i build kopiji ima isti SHA-256 74B2732A1762C160EF25E811B51D2AE7E9C11E6933DD9873A244B1B1C8EA9732. Regresiju blokiranih Go paketa ponoviti na poslovnom računaru uz TIS_ORACLE_TEST=0 i ostale opt-in vrednosti 0. Nema push-a pre odobrenja.

## Završna regresija na poslovnom računaru — 28.12.2026.

Na main verzijama backend `a87894c96cb7ef7d963ec50da4a39cf8b99f14e7` i frontend `1eafb0478492614bb3a03f1e49a9cbdede714565` korisnik je potvrdio završnu regresiju: Go testovi svih paketa, uključujući prethodno blokirane WAC pakete cmd/api, repository/oraclerepo i util, go build, go vet i git diff --check — PASS. TIS_ORACLE_TEST=0. Frontend Node 88/88, interceptor 8/8, browser 53/53 (ukupno 61/61 Chromium/interceptor), production build 5/5 — PASS. Ovo su dostavljeni rezultati poslovnog računara; prethodni lokalni BLOCKED nalazi ostaju istorijska evidencija.

PGI PDF Šema praktično ostaje NOT RUN zbog nedostupne mrežne lokacije; ruta, handler i frontend URL statički su potvrđeni kao nepromenjeni. Praktična provera naloga bez PGI role i produkcionog reverse proxy-ja ostaje otvorena, kao i ostali dokumentovani pretprodukcijski rizici. Faze 91.7 i 91.8 zadržavaju status završene. Komisijski izveštaj je i dalje zaseban razvojni obuhvat. Zadržani fixture nije predmet ove regresije niti čišćenja.

## Lokalno usklađivanje komisijske razvojne grane

Feature/pgi-monthly-report-commission lokalno je usklađena sa main nakon završne poslovne regresije 28.12.2026. Backend merge bez konflikta; frontend konflikt jedino u MMItem.jsx, razrešen kombinovanjem izabrane komisije i očekivanog centralnog user_id za postojeći PDF transport. Nije uvedena dodatna poslovna logika. Poređenje sa main potvrđuje identičnu registraciju svih pet PGI report ruta, authorizePGIMonthlyReport, PDF handler sa opcionim validiranim bindingom, kao i nepromenjenu pripremu (GET/SAVE/lock/identity) i frontend PDF transport. Direktan autorizovani pristup bez headera ostaje podržan; stvarni HTTP testovi blokirani WAC, ranija praktična potvrda odnosi se na main. U postojeći Chromium scenario komisije dodata je provera klika za komisiju 4, zahteva sa identitetom i prihvatanja sintetičkog vezanog PDF Blob-a. Scenario PASS.

Lokalna regresija feature grane: Node 89/89 PASS, Chromium/interceptor 62/62 PASS (8 interceptor + 54 browser), production build 5/5 PASS. Go internal/testsupport/preparationsave, models, repository/oraclerepo i token PASS (uključujući postojeće repository testove komisije); cmd/api, pdf i util BLOCKED Windows Application Control. Go build, vet i Git diff --check PASS. Oracle opt-in isključen; bez Oracle operacija. Testirane main i feature verzije ne treba poistovećivati. Dodatna praktična verifikacija komisijskog izveštaja, stvarni Oracle izvori/agregati, praktični non-PGI nalog, PDF Šema i produkcijski proxy ostaju otvoreni. Završeno uputstvo i originalni lokalni nacrt sačuvani. Main dokumentacioni commit i merge feature grana ostaju lokalni do posebnog odobrenja push-a.

Na poslovnom računaru ponoviti WAC-blokirane testove baš na komisijskoj feature grani: uz `TIS_ORACLE_TEST=0` i sve ostale Oracle opt-in vrednosti 0 izvršiti `go test ./cmd/api ./pdf ./util -count=1`, zatim kompletnu `go test ./... -count=1` regresiju. Rezultate ove grane evidentirati odvojeno od već potvrđenog main-a.

## Mesečni izveštaj po komisijama – frontend implementacija

Backend commit fa0dca00a15ec3331b44e0880bd594c839b0c8f4 praktično verifikovan na poslovnom računaru. Kompletni Go testovi, build i vet PASS, uključujući prethodno WAC blokirani paket. Dostavljeni rezultati EMSDB19CTEST za jul 2099: T1/ZAM dve stavke (Traj. kvar i Ispad), 120 MINUTES COMPLETE; T2/ZAM jedna stavka (Uključeno), 60 MINUTES COMPLETE; T1/DV EMPTY; T3/0 EMPTY, HOURS.

Frontend na feature/pgi-monthly-report-commission koristi effective_vrpd/effective_naziv_vrpd i fizički id_pi_dd; VN/DV prikazuju traj_raw i nenull traj_correction u posebno označenom redu. Grafikon zadržava sve prisutne šifre, uključujući nemapirane i NULL. Kompletan /mesecni odgovor sa duration_total kešira se po tački, komisiji, periodu i FUP-u, bez stranice u ključu. Aktivni detaljni ekrani zadržavaju dosadašnji kompletan prikaz; postojeće alternativne paginirane komponente koriste isti rezultat uz lokalno izdvajanje stranice. Zbir se ne računa iz prikazane stranice. T1/T2 koriste HH:MM, T3 DD:HH, uz različite prikaze EMPTY, COMPLETE i INCOMPLETE. T4 zadržava prikaz, sa istim izborom testnog perioda.

Za lokalni razvoj na poslovnom računaru eksplicitno uključiti testnu godinu (samo uz potvrđeno TEST odredište):

    Set-Location D:\react_workspace\tis_frontend
    $env:VITE_PGI_TEST_YEAR_2099 = '1'
    npm.cmd run dev:pogonski

Po završetku zaustaviti dev server i ukloniti varijablu: Remove-Item Env:VITE_PGI_TEST_YEAR_2099. Bez eksplicitnog opt-in-a, kao i u produkcijskom build-u, godina 2099 nije ponuđena i URL sa budućom godinom se ograničava na podrazumevanu dozvoljenu godinu. Nisu menjane lokalne konfiguracije.

Praktična frontend verifikacija predstoji. Na postojećem julskom fixture-u potvrditi T1/ZAM dve stavke i 02:00, T2/ZAM Uključeno i 01:00, T1/DV prazan rezultat, T3/0 prazan rezultat uz DD:HH. Za VN/DV proveriti izvorno trajanje i odvojenu korekciju, uključujući 00:00 gde postoji; uporediti poznati međuzbir i brojače sa API-jem. Potvrditi FUP, promenu perioda, komisije, grafikon, PDF sa vezivanjem identiteta, T4 i pripremu. Ne menjati fixture, Oracle objekte ili podatke. Zadržati otvorene pretprodukcijske provere.

Lokalno: Node testovi 94/94 PASS (pet novih testova), produkcijski build 5/5 PASS, ciljani Chromium testovi komisijskog prikaza i PDF identity binding PASS. Ponovljena kompletna Chromium/interceptor regresija 63/63 PASS (8 interceptor i 55 browser testova prema Node brojaču), uključujući produkcijski PGI scenario. Poznata Vite upozorenja zbog veličine paketa ostaju neblokirajuća.
### Vizuelne korekcije nakon prve praktične verifikacije

Po zahtevu korisnika izbor komisije koristi istu zajedničku Select komponentu (white) kao mesec i godina. Panel „Укупно трајање ставки“ uklonjen je sa svih T1–T3 detaljnih prikaza, uključujući prazne rezultate i alternativne paginirane tabele. Podaci se čitaju samo za prikaz stavki: postojeći kompletni prikazi koriste /mesecni, a alternativne paginirane komponente ponovo /mesecnip, bez dodatnog punog zahteva radi zbira. Backend duration_total ostaje dostupan za buduće usaglašavanje. Efektivne vrste, VN/DV korekcije, filteri i testni period ostaju očuvani.
Lokalna provera korekcija: Node 93/93 PASS (uklonjen test formatiranja uklonjenog prikaza), ciljani Chromium 3/3 PASS uključujući upoređivanje stila sve tri liste, odsustvo panela, korekciju 00:00, filter i PDF identity binding. PGI production build PASS uz poznato upozorenje o veličini paketa. Git diff --check PASS. Praktična potvrda izgleda predstoji.

### Grupisanje stavki detaljnog izveštaja T1–T3

Zajednički renderer prikazuje TEKST_EXCEL (description) samo posle poslednje filtrirane fizičke stavke punog ključa datizv_full, tipd, id1. Podaci su već deterministički sortirani po tom ključu u oba repository SELECT-a. Jednaki tekstovi različitih događaja ostaju odvojeni. Postojeći fizički brojevi, identitet, filteri, brojanje, kolone i raspored ostaju. U alternativnim paginiranim tabelama, ako postoje dalje stavke, koristi se prva stavka sledeće strane kao kontrola granice grupe, sa standardnim /mesecnip i istim cache ključem kao pri navigaciji. Ako kontrola ne uspe, prikazuje se greška učitavanja umesto nepotvrđenog kraja grupe. Aktivne nepaginirane tabele ne uvode dodatne zahteve. Backend, PDF, T4 i mesečna priprema nisu menjani.

Node 95/95 PASS (dva nova testa punog ključa i prelaska preko više stranica); ciljani Chromium 4/4 PASS, uključujući T1–T3 sa više stavki i istim tekstom različitih događaja, punu širinu teksta i stvarni alternativni paginirani prikaz sa grupom od šest stavki preko granice od pet stavki i povratkom na prvu stranu. PGI production build i git diff --check PASS. Praktična provera na poslovnom računaru predstoji.
### Efektivno trajanje u konačnom mesečnom izveštaju

Za VN i DV, T1–T3 detaljne tabele prikazuju samo effective_traj, bez oznake komisije ili drugog reda sa originalom. 00:00 je vidljivo; ako korekcija nedostaje, backend efektivna vrednost predstavlja originalno trajanje. Ostale komisije zadržavaju trajnje. PDF koristi isto pravilo izbora, uz postojeće formatiranje i geometriju; priprema i T4 ostaju očuvani. Node 95/95 PASS, ciljani Chromium 4/4 PASS (uključujući DV 00:00 i VN 02:30 bez prefiksa i originala), PGI production build i git diff --check PASS. Praktična verifikacija ekrana i PDF-a na poslovnom računaru predstoji.
Dodatne korekcije konačnog mesečnog izveštaja: zaglavlje „Почетак“ u svih šest T1–T3 tabela (kompletne i paginirane), dugme sa strelicom „Назад“ na T1–T4, sa direktnim povratkom na mesečni dashboard uz trenutni mesec, godinu i komisiju. Izbor 0 koristi originalne vrste i trajanja, a jedinstveni OR filter backend-a bez umnožavanja po komisijama ostaje na snazi. Ciljani Chromium scenario sa sintetičkim redovima potvrđuje originalne nazive u grafikonu i tabeli, dve fizičke stavke uključene preko više komisija, izostavljanje neizabranog događaja i povratak sa sve četiri tačke nakon promene konteksta. Završne lokalne provere: Node 95/95 PASS, ciljani Chromium 5/5 PASS, PGI production build i git diff --check PASS. Stvarno Oracle poređenje i PDF provera ostaju za poslovni računar.
### Kompaktni prikaz mesečnih izveštaja

Mesečni dashboard i detaljni prikazi T1–T4 koriste lokalni vizuelni standard zasnovan na odobrenoj formi pripreme. Komanda „Назад“ je iznad naslova levo. Zaglavlja i redovi koriste iste eksplicitne grid kolone i horizontalni padding, uključujući alternativne paginirane tabele; uklonjena je suvišna kolona zaglavlja u tim tabelama. T4 alternativna tabela koristi postojeći paginirani hook. Na uskim ekranima tabela ima sopstveno horizontalno skrolovanje. Stilovi su lokalni za mesečne izveštaje.

Lokalne provere: Node 95/95 PASS, ciljani Chromium 6/6 PASS, uključujući poravnanje svih osam varijanti tabela u 48 kombinacija rezolucije i teme. Nakon završne korekcije kontrasta ponovljena ciljana provera rasporeda 2/2 PASS. PGI production build PASS uz poznato upozorenje Vite-a o veličini paketa. Prikazi su provereni sa sintetičkim podacima; vizuelno odobrenje na poslovnom računaru predstoji. Primena standarda na dnevne i pogonske izveštaje sledi nakon tog odobrenja.

### Ujednačavanje PGI dashboarda i čitljivost mesečnih tabela

Praktična vizuelna provera prethodnog kompaktnog prikaza mesečnih izveštaja je uspešna prema potvrdi korisnika. Dnevni i pogonski dashboard sada koriste iste lokalne PGI stilove za raspored, kartice, kontrole, aktivnosti i grafikone. Dnevni i pogonski grafikon dele postojeću logiku svojih kategorija; mesečni grafikon i dalje broji sve efektivne šifre, uključujući nepoznate i nedostajuće. Paleta je eksplicitno vezana za šifre S_VRPD: APU 1 zeleno, 49 zeleno-tirkizno, ispad 47 crveno, ručni ispad 48 posebna crvena nijansa prema novom zahtevu; ostale poznate vrste zadržavaju izvornu paletu. Nepoznate šifre dobijaju stabilnu rezervnu boju.

Mesečne T1–T4 tabele koriste font 16 px za sadržaj i opis, prored opisa 1,5 i umereno veći padding. Jača donja ivica opisa označava kraj događaja, uz postojeće grupisanje i zajedničku definiciju kolona. Minimalne širine numeričkih kolona prilagođene su većem fontu. Veličine naslova, filtera, dashboarda i komande Nazad zadržane su. Dnevne i pogonske detaljne tabele nisu predmet ove korekcije.

Node 96/96 PASS, ciljana Chromium regresija 6/6 PASS, završna provera rasporeda posle prilagođavanja širina 2/2 PASS. Proverena su sva tri dashboarda i osam varijanti mesečnih tabela na 1440×900, 1024×768 i 420×800 u obe teme. PGI production build PASS (poznato Vite upozorenje za veličinu paketa). Git diff --check PASS. Lokalni prikazi koriste sintetičke podatke; praktična potvrda novih korekcija predstoji.

### Fiksirana zaglavlja i tipografija detaljnih PGI izveštaja

Detaljni mesečni, dnevni i pogonski ekrani koriste lokalni raspored sa fiksnim naslovom, kontrolama i komandom Nazad gde postoji. Sadržaj tabele se skroluje unutar sopstvene oblasti; zaglavlje kolona ostaje vidljivo, a postojeća paginacija dostupna i pri horizontalnom skrolovanju. Za izuzetno malu visinu prozora (do 420 px) dozvoljeno je skrolovanje glavnog sadržaja radi pristupa kontrolama. Tipografija je preuzeta iz postojećih stilova pripreme (1,25rem, prored 1,25, težina 400 za sadržaj i 600 za zaglavlje), uključujući tekst opisa. Očuvani su mesečno grupisanje, granice događaja i poslovne kolone. Tri alternativne dnevne paginirane tabele povezane su sa postojećim paginiranim hook-ovima; standardni API ugovori nisu menjani.

Node 96/96 PASS, ciljana Chromium regresija u Edge-u 6/6 PASS, uključujući 19 varijanti tabela u 114 kombinacija rezolucije (1440×900, 1024×768, 420×800) i teme, poređenje stvarne tipografije sa pripremom, vertikalno i horizontalno skrolovanje, vidljivost paginacije, prelazak dnevnih paginiranih prikaza između stranica i dostupnost kraja višerednih opisa. Prvobitni pokušaj pokretanja Chrome-a završio se greškom pri startovanju browsera; verifikacija je uspešno završena u Edge-u. PGI production build PASS, uz postojeće Vite upozorenje o veličini paketa. Git diff --check PASS. Praktična vizuelna potvrda na poslovnom računaru predstoji.

### Završni razmak i povratak sa detaljnih ekrana

Korisnik je praktično potvrdio tipografiju, raspored tabela i fiksirana zaglavlja. Na svim detaljnim izveštajima dodat je razmak od 12 px između naslova sa kontrolama i oblasti tabele. Postojeća komanda Nazad proširena je na sve dnevne i pogonske tačke, uz povratak na odgovarajući dashboard i očuvanje trenutnog datuma i RDC-a. Mesečni povratak zadržava period i komisiju. Parametri koji služe samo detaljnom prikazu (filter i stranica) ne prenose se na dashboard.

Node 96/96 PASS, ciljana Chromium regresija 7/7 PASS (uključujući povratak sa svih osam dnevnih i pogonskih tačaka nakon promene datuma i RDC-a, kao i 114 kombinacija rasporeda, razmaka i skrolovanja), PGI production build PASS uz postojeće Vite upozorenje i git diff --check PASS. Nove korekcije čekaju praktičnu vizuelnu potvrdu.

### Završna regresija – izolacija browser testa paginacije

Na poslovnom računaru: kompletni Go testovi, build i vet PASS; Node 96/96, interceptor 8/8 PASS; Chromium 57/59 PASS. Neposredni neuspeh bio je `daily second page` u scenariju `Monthly report compact layout aligns all headers and rows at multiple sizes`, a neuspeh roditeljske grupe predstavlja drugi rezultat FAIL.

Dijagnostika u lokalnom Chrome-u potvrdila je dva uslova presretanja fizičkog klika. K03 otvara TanStack Query DevTools, a sačuvano stanje panela i dalje važi posle ponovnog otvaranja aplikacije; na 420×800 otvoreni panel prekriva celo dugme paginacije. Dodatno, bez rezervisane širine scrollbara, centar dugmeta „Следећа“ pomera se sa x=349,03 na x=364,03 i pogađa zatvorenu DevTools ikonu. Kontrolisana simulacija ovog rasporeda reprodukovala je isti `daily second page` AssertionError. Tačna konfiguracija scrollbara poslovnog računara nije nezavisno merena.

Korekcija je ograničena na browser testove: zatvaranje nasleđenog DevTools panela pre provere rasporeda, hit-testing stvarne vidljive tačke postojećeg dugmeta, fizički CDP klik i ponavljanje T1 sa simuliranom geometrijom bez rezervisane širine scrollbara. Sačuvane su sve prethodne asercije, proširene proverama URL stranice i stvarnih zahteva za stranu 2 i 1. Potpuno nedostupno dugme i dalje obara test. Ukupni timeout roditeljske grupe povećan je sa 180 na 300 s zbog proširene matrice; pojedinačni rokovi čekanja i funkcionalne asercije ostaju isti. Produkcioni kod nije menjan.

Završna lokalna regresija u Chrome-u: Node 96/96 PASS, Chromium 59/59 PASS i interceptor 8/8 PASS (67/67 ukupno, 238,7 s). Scenario rasporeda PASS (72 s), roditeljska grupa PASS (206,2 s). Log potvrđuje zatvaranje nasleđenog panela i klik na vidljivi deo dugmeta u simuliranom slučaju. Git diff --check PASS. Ponovna kompletna regresija na poslovnom računaru predstoji. Build nije ponavljan jer je izmena isključivo testna/dokumentaciona.


## Završno prihvatanje komisijskih izveštaja i PGI vizuelnog standarda — 30.12.2026.

Korisnik je potvrdio završnu praktičnu verifikaciju i rezultate kompletne regresije na poslovnom računaru. Faze 91.7 i 91.8 ostaju formalno završene, a mesečni izveštaj po komisijama i vizuelno ujednačavanje PGI prihvaćeni su na `feature/pgi-monthly-report-commission`. Dokumentacioni commit/push na feature granama i lokalna main integracija su odobreni; main push i produkcijsko objavljivanje ostaju zasebne aktivnosti.

| Repozitorijum | Testirani feature SHA | Main SHA |
|---|---|---|
| ddn_rdc | `9d97e28907d75e3e54abe6564eaa205c04408b5c` | `86d41cae0b6ccf4abb08c8a16259a0608dffde1f` |
| tis_frontend | `24081927522b63fe9623e41b189805c7a6ea09c2` | `c4822dac60422c8161664e7a18ef938b5f1e1c11` |

Lokalni i udaljeni SHA sva četiri ref-a potvrđeni su 30.12.2026. Oba razvojna stabla na poslovnom računaru bila su čista. U kućnom frontend workspace-u originalni lokalni nacrt je namenski untracked.

| Provera poslovnog računara | Rezultat |
|---|---|
| Go test svih sedam testnih paketa (TIS_ORACLE_TEST=0), build i vet | PASS |
| Node | 96/96 PASS |
| Interceptor | 8/8 PASS |
| Chromium | 59/59 PASS |
| Production build | 5/5 PASS |
| Git diff check | PASS u oba repozitorijuma |

Ponovljena Chromium regresija potvrđuje korigovani scenario dnevne paginacije iz prethodnog odeljka, uključujući izolaciju DevTools stanja, fizičke klikove, 114 kombinacija detaljnih prikaza i postojeće provere autentifikacije, zaključavanja, SAVE-a, istorije i navigacije. Prethodni WAC blokirani Go paketi sada su prošli. Ova regresija je izvršena sa isključenim Oracle opt-in-om; kompletne Oracle BEFORE/AFTER provere ostaju zasebna aktivnost.

Prihvaćen je konačni prikaz T1–T4 sa izborom svih komisija, efektivnim vrstama i VN/DV trajanjem (jedna efektivna vrednost, uključujući 00:00), originalnim vrednostima za izbor 0 i grupnim tekstom vezanim za puni ključ. Backend zadržava duration_total, frontend zadržava odobreni raspored bez panela ukupnog trajanja. Ujednačeni dashboardi i detaljni mesečni, dnevni i pogonski izveštaji koriste kompaktne kontrole, odobrenu tipografiju, fiksirana zaglavlja i lokalno skrolovanje; Nazad čuva izabrani kontekst. Priprema i uputstvo 1.0 ostaju očuvani. Tracked Markdown uputstvo, HTML i PDF imaju identične Git blob vrednosti na main i feature; PDF SHA-256 je 74B2732A1762C160EF25E811B51D2AE7E9C11E6933DD9873A244B1B1C8EA9732. Originalni untracked Markdown SHA-256 ostaje 4F3F461C5450B67C09620B982C66242037C13685B344E5CA1A025CC22A6DDAC8.

### Integracija i produkcijske zavisnosti

Merodavan redosled i detaljan plan pripreme, spajanja, objavljivanja i rollback-a nalazi se u [MONTHLY_REPORT_COMMISSION_VIEW_PLAN.md](../../../go_workspace/ddn_rdc/docs/MONTHLY_REPORT_COMMISSION_VIEW_PLAN.md#12-plan-spajanja-i-kontrolisanog-objavljivanja). Oba main ref-a su preci razvojnih grana (fast-forward moguć). Lokalni fast-forward merge je odobren; main push i deployment zahtevaju zasebna odobrenja. Sačuvati WIP grane, originalno uputstvo i lokalne konfiguracije.

Novi backend zahteva prošireni VALID PGI.PI_MM_V sa 127 kolona, uključujući novih deset kolona eksplicitno čitanih u oba list upita čak i za komisiju 0. Na EMSDB19CTEST potvrđena je parcijalna Oracle verifikacija i konkretni API rezultati. Produkcioni view sa starom projekcijom 117 kolona nije kompatibilan sa novim upitima. Potrebni su stvarni produkcijski DDL, grantovi, zavisnosti, očuvanje prvih 117 kolona i kompletni BEFORE/AFTER postcheck dokazi, kao i preostali Oracle objekti pripreme. Instalirati prošireni view i zavisnosti pre aktivacije novog backenda; pod pauziranim PGI saobraćajem uskladiti sve backend instance pa frontend. Rollback i produkcijski identitet zahtevaju zasebnu potvrdu DBA. PI_TRAJANJE i PI_T4_MM_V ostaju nepromenjeni, SLANJE_POGIZV zasebna ručna migracija. Eventualni backfill PI_DD.ID_PI_PI ostaje otvorena poslovna odluka. Jul 2099 TEST fixture ostaje očuvan do odobrenog čišćenja.

Provera mogućeg automatskog deploymenta: u oba repozitorijuma nema pronađenih verzionisanih deployment workflow-a na main ili feature niti lokalnih nestandardnih Git hook-ova. Read-only GitHub Actions API pokazuje samo Dependency Graph workflow na backendu, 0 frontend workflow-a; deployments API 0 zapisa za oba. Pages API 404 i hooks API 401. Spoljni CI/CD, webhook/Apps i server koji prati main ostaju neprovereni. Korisnik je 30.12.2026. potvrdio da se frontend i backend objavljuju isključivo ručno i da push na main ne pokreće automatski produkcijski deployment. Ova potvrda razrešava pitanje načina objavljivanja; Oracle migracija, postcheck i kontrolisan rollout ostaju zasebno odobrene aktivnosti.

Otvorene provere: R01–R07, PRE-01–PRE-03, A29.4 i preostali A36, produkcijski HTTPS/CORS/proxy i kolačići, odloženo Oracle cancellation, proxy logovanje, praktični non-PGI korisnik, PDF Šema (NOT RUN zbog mrežne lokacije), REG-02 na produkcionom reverse proxy-ju, operativni smoke i kompletna Oracle kardinalnost. Dokazi i odgovornosti u backend planu i postojećem frontend vodiču. Očuvati zaštitu identity binding-a i Forms optimističke provere, kao i anoniman pristup statičkom uputstvu sa demonstracionim podacima; poverljivi sadržaj zahteva zasebnu zaštitu.

Odobreni su dokumentacioni commit/push na feature granama i lokalni fast-forward merge sa završnom regresijom. Main push, ručno produkcijsko objavljivanje i Oracle migracija čekaju posebna odobrenja.
