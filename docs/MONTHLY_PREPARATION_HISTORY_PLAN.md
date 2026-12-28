# 91.8.A — Pregled istorije izmena mesečne pripreme PGI

91.8.A je odobrena, a 91.8.B/C implementirane i praktično verifikovane 24.12.2026. u obimu navedenom u poslednjem odeljku. Formalno zatvaranje i dalje čeka poslovnu potvrdu završnih korekcija A.

## Obuhvat i postojeći izvori

Korisnik otvara „Историја измена“ iz mesečne pripreme u režimu pregleda ili izmene. Prikaz je read-only. Evidencija obuhvata stvarno promenjena polja koja je WEB SAVE upisao zajedno sa poslovnim izmenama. Uspešan no-op nema istoriju. Direktan Forms upis može promeniti trenutno stanje i izazvati optimistički konflikt, a ovaj audit ga ne beleži. U dijalogu stalno prikazati „Приказане су измене сачуване у веб апликацији. Директне измене у Oracle Forms-у нису обухваћене овом евиденцијом.“

| Izvor | Identifikacija | Obuhvat |
|---|---|---|
| `PGI.PI_DDD_HIST` | Tačan `DATIZV` do sekunde, `ID_S_TIPD`, `ID1` | Grupni izbori `KOM1–KOM8`, `TEKST`, a za T4 i `OPIST4`, prema postojećem SAVE ugovoru. |
| `PGI.PI_DD_HIST` | Fizički `ID_PI_DD`, uz proveru pripadnosti punom grupnom ključu u trenutnom skupu pripreme | `OPIS`, `NAPOMENA_ZAM/VNO/DV`, `ID_S_VRPD_ZAM/VNO/DV`, `TRAJ_VNO/DV`, prema matrici SAVE prava. |

Obe tabele imaju `ID`, `ID_USER`, `ID_KOR`, `ID_S_KOM`, `NAZIV_POLJA`, `STARA_VREDNOST`, `NOVA_VREDNOST`, `TIP_AKCIJE`, `DATIZM`, `IZVOR` i `ID_OPERACIJE`. ID operacije je potvrđen kao `VARCHAR2(64 BYTE) NOT NULL`; aplikacija upisuje kanonski UUID. SAVE upisuje `U`, `WEB` i `SYSTIMESTAMP` po istorijskom redu. Vreme pojedinih redova istog batch-a može se razlikovati. `ID2` nije stabilan identifikator stavke. Velike decimalne ključeve i istorijski ID prenositi kao stringove. T4 u javnom ugovoru ima samo grupu, čak i kada Oracle ima pomoćni fizički slog.

Dokumentacija i kod potvrđuju ugovor upisa. Pre B proveriti read-only metapodatke stvarne baze za fizički tip, preciznost i vremensku zonu `DATIZM`, postojeće indekse, SELECT privilegije za istoriju i šifarnike pod TED nalogom i eventualne stare izvore ili akcije. Pregledati `ALL_TAB_COLUMNS`, `ALL_IND_COLUMNS` sa `ALL_INDEXES` i postojeće grantove. Očekuje se korišćenje postojećih tabela i indeksa. DDL, dodatne privilegije ili nova Oracle infrastruktura zahtevaju konkretan nalaz i posebno odobrenje.

## Vidljivost i kontekst

- Svaki korisnik autorizovan za mesečnu pripremu vidi kompletnu WEB istoriju dostupnog događaja ili stavke, uključujući izmene svih komisija. Komisijska prava za upis ostaju odvojena. `ID_KOR` i `ID_S_KOM` autora dolaze iz istorijskog reda, bez ponovnog izvođenja iz trenutnog poslovnog profila autora.
- Oba GET endpointa koriste postojeći JWT i `authorizeBoundPreparation` sa obaveznim `X-PGI-Preparation-Identity`. Provera ključem ili kursorom uvek sledi autorizaciju. Pravila dostupnosti moraju pratiti postojeći prikaz: T1–T3 koriste `PI_MM_PRIP_V` i pravilo T3 za otvorene događaje poslednjeg dana, T4 koristi `PI_T4_MM_PRIP_V`. Ne izlagati istoriju obrisanog, nepovezanog ili trenutno nedostupnog cilja. Proveru povezati sa čitanjem u istom SQL iskazu ili doslednom read-only snapshot-u. Bez acquire-a, heartbeat-a, release-a i SAVE-a.
- Korisnika razrešiti jednim spojem sa `TED.TIS_USERS.ID`, po obrascu lock statusa `FULL_NAME`, pa `USERNAME`. Komisiju razrešiti preko `PGI.S_KOM.ID`, uz prikaz aktuelne oznake i punog naziva. Koristiti opcione spojeve kako nedostupan ili neaktivan šifarnik ne bi uklonio istorijski zapis. Kada nema naziva, prikazati „Корисник није доступан“ odnosno „Назив комисије није доступан“. Ugovor ne čuva snimak istorijskog imena, pa dokumentovati da se oznake razrešavaju iz današnjih šifarnika.

## Korisnički prikaz

Dijalog sa naslovom „Историја измена“ otvara se iz postojeće selekcije. Zadržati selekciju, pretragu, stranicu, splitter, lokalni draft i fokus povratkom na dugme. T1–T3 imaju odvojene prikaze „Историја догађаја“ i „Историја ставке“. T4 ima samo istoriju događaja. Grupni prikaz prikazuje promene grupnih polja, a prikaz stavke samo promene fizički izabrane stavke. Ako jedan SAVE zahvati oba nivoa, isti ID operacije povezuje njihove odvojene prikaze. Ne širiti pojedinačni prikaz na druge stavke ili događaje iz istog batch-a.

Zaglavlje „Тренутно стање“ koristi poslednje učitano serversko stanje izabrane selekcije, bez lokalnog draft overlay-a. Ponovo koristiti `reportDate`, `eventTime` i postojeći poslovni izbor naziva/vrste iz `preparationDisplay.js` i tabele. Tehnički `ID1`, `ID2` i `ID_PI_DD` ostaju u zahtevima i internim ključevima i ne prikazuju se u zaglavlju niti u vidljivim identifikatorima.

| Tačka | Podaci u zaglavlju |
|---|---|
| T1 | DATIZV, T1, šifra i naziv objekta, početak/kraj, vrsta pogonskog događaja, trafo/DV strana ili trajanje i uzrok kada su dostupni. |
| T2 | DATIZV, T2, objekat, početak/kraj, vrsta događaja, trajanje i grupa razloga/razlog prema prikazu T2. |
| T3 | DATIZV, T3, objekat, vrsta događaja, početak/kraj sa datumom i vremenom, trajanje DD:HH i uzrok. Očuvati nedostajući završetak. |
| T4 | DATIZV, T4 i dispečerski centri MRC. Koristiti raspoložive grupne podatke za kontekst. Ne prikazivati polja pojedinačne stavke kojih nema u T4 ugovoru. |

U grupnom prikazu T1–T3, kada objekat i vremena dolaze iz izabrane stavke, označiti ih kao kontekst te stavke. Trenutna komisijska korekcija i efektivna vrsta mogu pomoći identifikaciji u zaglavlju. Stare i nove vrednosti u kartici istorije uvek su stvarne sačuvane vrednosti polja u auditu.

Operacije su poređane od najnovije ka najstarijoj. Zaglavlje operacije prikazuje datum i vreme, korisnika, komisiju, WEB i broj promena u izabranom obuhvatu. Polje ima poslovni naziv, npr. „Избор комисије“, „Напомена“, „Врста догађаја“, „Трајање“ ili „Текст догађаја“, uz oznaku komisije kad je relevantna. Odvojiti oznake tog polja od komisije autora. Za vrstu događaja razrešiti i stare neaktivne šifre gde su još dostupne, uz oznaku da je naziv iz sadašnjeg šifarnika. Za nedostajuću vrstu ili neprepoznato istorijsko polje prikazati bezbednu rezervnu oznaku i sačuvati upisanu vrednost.

Prikaz „Претходна вредност“ i „Нова вредност“ koristi svetlocrvenu i svetlozelenu pozadinu u svetloj temi i odgovarajuće zatamnjene tonove visokog kontrasta u tamnoj. Oznake i raspored daju značenje i bez boje. Razlikovati `NULL`, prazan CLOB, jedan razmak, `0` i `1`. `NULL` komisijske korekcije označava njeno poništavanje. Prikazati višeredni Unicode tekst kao tekst sa lokalnim skrolovanjem i prelamanjem. Bez renderovanja HTML-a iz baze.

## Predloženi API

| Ruta | Parametri i rezultat |
|---|---|
| `GET /mesecni/priprema/istorija` | Obavezni `datizv=YYYY-MM-DDTHH:mm:ss`, `tipd=1..4`, `id1`, `obuhvat=dogadjaj\|stavka`. `idPiDd` je obavezan samo za stavku i zabranjen za T4. Fiksno 20 celih operacija po stranici, uz opcioni `cursor`. Odgovor sadrži `operacije` i `sledeciKursor`, bez CLOB sadržaja. |
| `GET /mesecni/priprema/istorija/vrednosti` | Isti ciljni parametri, bez paginacije, plus decimalni `idIstorije` iz liste. Odgovor vraća prethodnu i novu vrednost samo tog reda, uz stanje `null\|empty\|content`. |

Predlog sažetog odgovora liste:

```json
{
  "operacije": [{
    "idOperacije": "b325edbf-d951-4f24-9b30-476b43fc8d3f",
    "vreme": "2026-12-23T11:15:31.125000Z",
    "korisnik": "Име Презиме",
    "komisija": { "sifra": "2", "naziv": "Назив из шифарника" },
    "izvor": "WEB",
    "izmene": [{ "idIstorije": "305", "polje": "opis", "labela": "Опис ставке",
      "prethodno": { "stanje": "empty", "duzina": 0 },
      "novo": { "stanje": "content", "duzina": 4300 } }]
  }],
  "sledeciKursor": null
}
```

Primer detalja je `{"idIstorije":"305","prethodno":{"stanje":"empty","vrednost":""},"novo":{"stanje":"content","vrednost":"..."} }`. U stvarnom odgovoru sadržaj je potpun. `NULL` koristi JSON `null`. Prema dostavljenom DDL-u obe kolone `DATIZM` su `TIMESTAMP(6) WITH TIME ZONE`. Repository prevodi trenutak u UTC u Oracle upitu i prenosi svih šest decimalnih mesta, uključujući kursor. Vremenska zona poslovnog datuma `DATIZV` se time ne menja.

Paginirati po celim operacijama u ciljanom skupu, sa keyset kursorom `(MAX(DATIZM), ID_OPERACIJE)` u opadajućem redosledu i stabilnim redosledom polja po istorijskom `ID`. Najpre odabrati operacije unutar autorizovanog ključa, zatim njihove redove ponovo unutar istog ključa. Kursor validirati prema formatu i vezati za izabrani cilj. On ne daje pristup niti zamenjuje proveru svakog zahteva. Osvežavanje vraća prvu stranicu; nova čuvanja mogu se pojaviti iznad prethodno učitane stranice. Bez ukupnog COUNT-a za prvu verziju.

Izlistavanje prenosi samo stanja i Oracle dužine po staroj i novoj vrednosti, uz eksplicitne indikatore za `NULL` i `EMPTY_CLOB`. Dužinu označiti kao Oracle jedinice CLOB-a, bez obećanja da je broj UTF-8 bajtova ili grapheme klastera. Učitati jedan par vrednosti na zahtev, sa direktnim CLOB čitanjem bez skraćivanja i bez `DBMS_LOB.SUBSTR` za pun sadržaj. Nedostajući sadržaj za stanje `content` tretirati kao grešku, bez vraćanja nepotpunog teksta. Izmeriti najveće postojeće vrednosti pre uvođenja dodatnih limita ili streaminga.

Koristiti `Cache-Control: no-store` i stabilne kodove. `200` sa praznim nizom za dostupan cilj bez istorije, `400 invalid_request` za loše parametre, postojeći `401/403` i `409 ambiguous_profile` za autorizaciju, `409 preparation_identity_mismatch` za nepodudaranje, isti `404 history_not_found` za nepostojeći ili nedostupni cilj/istorijski red, `503` privremena nedostupnost, `500` interna greška. Bez sadržaja istorije ili tehničkih detalja u logovima i porukama.

## Frontend arhitektura

Dodati PGI servise pored `apiMMPreparation.js` i query hook u `features/monthlyPreparation`, sa posebnim ključevima za obuhvat, cilj, identitet, generaciju, kursor i pojedinačnu vrednost. Ponovo koristiti postojeći PGI transport vezan za identitet, zaštitu zakasnelih odgovora i quarantine za 409. Uključiti history upite u postojeću invalidaciju/čišćenje pripreme kod gubitka identiteta. Istorijske CLOB vrednosti zadržati samo za otvoreni prikaz, uz otkazivanje upita i uklanjanje detaljnog keša pri zatvaranju ili promeni cilja. Posle potvrđenog SAVE-a osvežiti istoriju za pogođene prikaze.

Integrisati dugme u postojeći prikaz selekcije bez uvođenja nove aplikativne rute ili promene navigacionog guarda. Dijalogu dati jasan naziv, fokus pri otvaranju i povratak fokusa, Escape i stanja učitavanja, prazne liste i greške. Greška detalja ne zatvara celu listu. Otvaranje, zatvaranje ili prebacivanje taba istorije ne pozivaju poslovne mutacije niti resetuju lokalni rad. Postojeći heartbeat aktivne edit sesije ostaje nezavisan.

## Faze 91.8.A–E i kriterijumi prihvatanja

| Faza | Isporuka i uslov prelaska |
|---|---|
| 91.8.A | Usaglasiti specifikaciju, API, obuhvat prikaza, dužine i paginaciju. |
| 91.8.B | Read-only repository i modeli, uz potvrđene metapodatke i plan upita. Izolovano testirati oba izvora, puni T3 ključ, fizičku stavku, T4, nazive, stabilan kursor i sve CLOB reprezentacije. |
| 91.8.C | GET handleri i HTTP ugovori. Provere JWT-a, tuple mismatch-a, pristupa nezavisno od komisije i odbijanja tuđeg ili nedostupnog cilja i detalja. Potvrditi da endpointi ne zovu mutacije. |
| 91.8.D | Dugme, dijalog, dva obuhvata, poslovna zaglavlja T1–T4, poređenje i lenjo učitavanje. Proveriti fokus, obe teme, dugačak tekst, bezbedan prikaz, očuvanje selekcije/draft-a i uklanjanje poslovnog sadržaja pri promeni identiteta. |
| 91.8.E | Na poslovnom računaru read-only uporediti listu i detalj sa istorijskim redovima Oracle testne baze i odobrenim fixture-om. Potvrditi grouping jednog SAVE-a, redosled, druge komisije, neaktivne/missing šifarnike, prazan skup, stabilno listanje i nepromenjene poslovne i lock slogove. Zaključiti merenjima odziva, buildovima i zapisom o praktičnoj verifikaciji. |

Usvojeni su odvojeni tabovi za T1–T3, samo događaj za T4, 20 celih operacija po stranici, detalj jednog polja na zahtev i nazivi iz aktuelnih šifarnika. Repository B koristi binarno poređenje operacionog ID-ja kao tie-breaker, 21. operaciju samo kao signal nastavka i opcione spojeve za korisnika i komisiju. List upit projektuje samo metapodatke CLOB-a. Detail upit čita kompletan par direktno i proverava konzistentnost stanja. `NULL`, prazan CLOB i sadržaj su eksplicitna stanja, a razmak se prenosi kao sadržaj bez trimovanja.

Na poslovnom računaru izvršiti [read-only precheck pod TED](../../../go_workspace/ddn_rdc/docs/oracle/monthly-preparation-save/history-read-precheck.sql) posle potvrde odredišta EMSDB19CTEST. Potvrditi obe kolone `DATIZM`, postojeće indekse i uspeh upita bez redova za efektivne SELECT privilegije. Upitne planove, stvarni read-only Oracle prolaz i ponašanje Oracle drajvera sa dugim CLOB vrednostima proveriti pre formalnog prihvatanja.

### Implementacija 91.8.C

Obe rute su u postojećoj autentifikovanoj grupi i koriste `authorizeBoundPreparation`. Primenjuju se postojeći CORS i bezbednosni middleware pripreme, `Cache-Control: no-store`, stabilni kodovi i izostavljanje istorijskih URL-ova iz aplikativnog access loga. Kursor je transportni token formata Base64url, vezan za pun ciljni ključ i obuhvat. Klijentski kursor i identifikatori ne daju ovlašćenje. Repository ponovo proverava pripadnost cilja i istorijskog reda pri svakom čitanju.

PGI akcija otvara nativni modal sa fokusom, Escape zatvaranjem i tab navigacijom strelicama. Zaglavlje koristi potvrđene podatke odgovarajućeg izabranog reda. TanStack query ključevi uključuju identitet i generaciju, ključ događaja, fizički ID ako je izabran, kursor ili ID istorije. Upiti se otkazuju pri napuštanju prikaza, a keš bez posmatrača se uklanja. Privremeni auth blok uklanja dijalog iz prikaza, a potvrđena promena identiteta briše prethodni kontekst. Otvaranje istorije nema sopstvene lock niti SAVE operacije. Ako je edit sesija već aktivna, njen redovni heartbeat ostaje nezavisan.

### Praktična provera na poslovnom računaru

Pre prvog koraka ažurirati oba repozitorijuma. Ako status pokazuje lokalnu izmenu, prvo je sačuvati uz očuvanje lokalne konfiguracije i korisničkih fajlova. Koristiti isključivo fast-forward i zabeležiti oba testirana SHA.

```powershell
Set-Location D:\go_workspace\ddn_rdc
git status -sb
git pull --ff-only origin main
git rev-parse HEAD
$env:TIS_ORACLE_TEST = '0'
Get-ChildItem Env:TIS_ORACLE_TEST_* | Remove-Item
go test ./cmd/api -run '^TestPreparationHistoryHTTP$' -count=1
go test ./repository/oraclerepo -run '^TestPreparationHistory' -count=1
go test ./... -count=1
go build ./...
go vet ./...
git diff --check

Set-Location D:\react_workspace\tis_frontend
git status -sb
git pull --ff-only origin main
git rev-parse HEAD
node --test (rg --files -g '*.test.js' -g '!node_modules')
$env:PGI_TEST_BROWSER = "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
Remove-Item Env:PGI_SCENARIO -ErrorAction SilentlyContinue
node --test (Get-ChildItem tools/preparation-interceptor/*.test.mjs | ForEach-Object FullName)
npm.cmd run build
git diff --check
```

Preći na praktični deo posle prolaska automatizacije. Pokrenuti backend, portal i PGI prema [postojećoj lokalnoj konfiguraciji](MONTHLY_PREPARATION_FRONTEND_TEST_GUIDE.md). U koraku 1 izvršiti samo Oracle read-only precheck. Sačuvati ishod svakog koraka i testirane SHA. Za slučajeve bez odgovarajućih istorijskih podataka evidentirati NOT RUN umesto kreiranja novih redova.

1. Pokrenuti read-only TED precheck. Pokrenuti i `go test ./cmd/api -run '^TestPreparationHistoryHTTP$' -count=1`, zatim kompletnu Go regresiju uz `TIS_ORACLE_TEST=0` i uklonjene dodatne Oracle opt-in promenljive. Zaustaviti se ako privilegije, tipovi ili HTTP test ne odgovaraju ugovoru.
2. Snimiti read-only početni inventar odobrenog julskog fixture-a `2099-07 / 20261221122515`, posebno za stavku `1113002` i istorijske ID 302–305. Otvoriti istu selekciju na dva ovlašćena naloga različitih komisija. Uporediti redosled, vrednosti, autora i komisiju sa Oracle SELECT rezultatima. Očekivati isti poslovni audit u oba prikaza. Prazna istorija je validan rezultat za raspoloživi cilj.
3. U T1–T3 proveriti oba taba i poslovno zaglavlje, a u T4 samo događaj. Proveriti da detalj drugog događaja/stavke daje 404 i da neusaglašeno identitetsko zaglavlje daje 409. Kada odobreni podaci imaju više od 20 operacija, proveriti sledeću stranicu bez cepanja operacije. Ako podataka nema, poslovno testiranje te veličine ostaje NOT RUN, uz lokalnu sintetičku proveru.
4. Otvoriti detalj postojeće duge vrednosti ako je dostupna i porediti sadržaj sa read-only rezultatom. Potvrditi prikaz `NULL`, `EMPTY_CLOB`, razmaka i višerednog Unicode teksta gde testni podaci omogućavaju. Proveriti tastaturu, čitač ekrana, obe teme i uži prozor. Posle otvaranja i zatvaranja istorije pri aktivnom draftu proveriti nepromenjenu selekciju i lokalne izmene.
5. Kontrolisano odložiti read-only odgovor, promeniti identitet i potvrditi da prethodni modal, keš i odgovor ostaju nedostupni. U Network panelu razlikovati GET pozive istorije od redovnog heartbeat-a već aktivne sesije. Istorija u read-only režimu ne šalje ACQUIRE, RELEASE ni SAVE. Po završetku uporediti lock i istorijski inventar sa početnim. Fixture zadržati bez čišćenja.

Procena je 30–45 minuta aktivnog rada, uz dodatno vreme za pripremu okruženja. U ovom ciklusu Oracle i fixture nisu kontaktirani.

Lokalna verifikacija 91.8.C: Node **80/80 PASS**, Chromium i interceptor **61/61 PASS**, produkcijski buildovi **5/5 PASS**, Go build i vet **PASS** i git diff --check u oba repozitorijuma **PASS**. Chromium je koristio sintetičke odgovore za T1–T4, stranicu sa 20 operacija, nedostajuća imena, NULL/prazan CLOB/razmak, Unicode iznad 4000 bajtova, obe teme, očuvanje draft-a i zakasneli odgovor prethodnog identiteta. Go HTTP test je kompajliran, a izvršavanje je **BLOCKED** zbog Windows Application Control-a. U kompletnoj Go regresiji `cmd/api`, `models`, `token` i `util` su **BLOCKED**, dok su repository i test support prošli.

## Izvori

- [Specifikacija mesečne pripreme](../../../go_workspace/ddn_rdc/docs/MONTHLY_REPORT_SPECIFICATION.md), [analiza](../../../go_workspace/ddn_rdc/docs/MONTHLY_REPORT_ANALYSIS.md) i [napredak](../../../go_workspace/ddn_rdc/docs/MONTHLY_REPORT_PROGRESS.md).
- [Specifikacija autorizacije](../../../go_workspace/ddn_rdc/docs/AUTHORIZATION_SPECIFICATION.md) i [backend kontekst](../../../go_workspace/ddn_rdc/docs/BACKEND_CONTEXT.md).
- [Oracle SAVE i istorija](../../../go_workspace/ddn_rdc/repository/oraclerepo/piMMPreparationSave.go), [read query](../../../go_workspace/ddn_rdc/repository/oraclerepo/piMMPreparation.go) i [HTTP vezivanje identiteta](../../../go_workspace/ddn_rdc/cmd/api/piMMPreparationIdentity.go).
- [Frontend plan editovanja](MONTHLY_PREPARATION_EDITING_PLAN.md), [formatiranje prikaza](../apps/pogonski-izvestaj/src/features/monthlyPreparation/preparationDisplay.js) i [forma](../apps/pogonski-izvestaj/src/pages/MonthlyPreparation.jsx).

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
