# 91.7 – Editovanje mesečne pripreme PGI

## Odobrena analiza 91.7.A

- Postojeća React forma 91.6 ostaje osnova za pregled, grupisanje, lokalnu pretragu i paginaciju, selekciju, splitter i temu. Uređivanje koristi potvrđene GET, lock, SAVE i LOV ugovore iz 91.3–91.5.
- PGI komande koriste namenski cookie transport bez automatskog replay-a. Zajednički apiFetch zadržava postojeće ponašanje za GET i ostale aplikacije.
- Lock token ostaje u memoriji taba i koristi se tačno kako stiže sa servera. Primer tokena je `0123456789ABCDEF0123456789ABCDEF`. Oracle izdaje velika slova, dok Go sintaksna provera prihvata obe veličine slova. Frontend ga ne transformiše. Token i poslovni sadržaj ne idu u aplikativne logove, storage ili TanStack mutation cache. Standardni Network panel browsera može prikazati HTTP zahtev.
- Jedan aktivan draft za izabranu tačku. Pre promene tačke sa izmenama korisnik bira sačuvaj, odbaci ili ostani. Lock se zadržava pri promeni tačke u istom mesecu.
- Odluka o data router-u je odložena do 91.7.E. Promene routinga, zajedničkog layout-a i odjave zahtevaju zasebnu analizu uticaja i odobrenje.
- Odobreni su izolovani testovi čistih funkcija bez novih zavisnosti, kontrolisani HTTP scenariji i manuelna provera na poslovnom računaru. Pregled istorije pripada 91.8.

## Redosled realizacije

| Korak | Obim | Provera prihvatanja |
| --- | --- | --- |
| 91.7.B | API servisi, read-only query hookovi, matrica, draft i batch | Precizni ugovori, nema replay-a, sirovi origin na nivou polja, jedan atomski batch, UTF-8 i 20 MiB |
| 91.7.C | Lease lifecycle i toolbar, uključujući „Започни измене“ i „Заврши измене“ | Acquire je eksplicitan, jedan token po tabu i periodu, heartbeat na 30 s, odgovor servera određuje potvrđeno važenje. Lease od pet minuta i zadržavanje tokena pri promeni tačke istog meseca. Gubitak lease-a blokira upis. |
| 91.7.D | Edit kontrole prema komisiji i tački | Original, korekcija i efektivni prikaz imaju zasebne uloge. Reset korekcije šalje NULL. T4 nema pojedinačne stavke. OPIS i TEKST ostaju nezavisni. |
| 91.7.E | Povezivanje SAVE-a, konflikata i zaštite nesačuvanih izmena | Jedan SAVE bez automatskog pokušaja, refetch posle potvrđenog upisa, draft ostaje pri konfliktu ili nepoznatom ishodu. Analiza navigacije i odjave prethodi izmenama tih delova. |
| 91.7.F | Izvršavanje provera i poslovna verifikacija | Build i provere frontenda, read-only regresija i browser provera protiv odobrenih testnih podataka na EMSDB19CTEST. |

## 91.7.B – Implementirano, izvršavanje testova predstoji

GET status i LOV koriste postojeći autentifikovani GET klijent. POST acquire, PUT heartbeat, POST release i POST save prolaze kroz namenski transport sa jednim pozivom fetch-a i `credentials: include`. Release 204 se obrađuje bez JSON parsiranja. Greške pružaju status, stabilan kod, strukturirani položaj prvog konflikta i identifikator operacije ako je commit nepoznat. Greška prenosa ili nečitljiv odgovor na mutation označavaju nepotvrđen ishod.

Draft čuva neizmenjivi prikaz skupa izmena i prvi sirovi original za svako polje. Poslednja nova vrednost zamenjuje prethodnu, a povratak na original uklanja izmenu. Čuvanje obuhvata puni Oracle ključ do sekunde, decimalne ID stringove i preciznu razliku između NULL, razmaka, praznog CLOB-a i izbora 0 ili 1. LOV servis vraća aktivne vrste po tački; pripadnost vrste, dozvolu, trenutne originalne vrednosti i lock definitivno proverava server. Limit se proverava nad finalnim JSON telom u UTF-8 bajtovima.

Pripremljeni Node testovi pokrivaju matricu i granice, sirove vrednosti, grupisanje i poništavanje draft-a, Unicode i limit finalnog tela, 204, 401 bez replay-a, stabilan konflikt i nepotvrđen ishod. Priprema modula ne uključuje vezivanje za postojeću formu. Statički pregled i git diff --check su izvršeni. Zbog privremenog ograničenja kućnog računara nisu pokretani Node testovi, frontend ili backend build, lint, razvojni serveri, Oracle skripte i integracioni testovi. Pre 91.7.C proveriti pripremljene testove i PGI build na poslovnom računaru i dobiti odobrenje za početak lifecycle implementacije.

## 91.7.C – Lease lifecycle i režimi forme

Odobren je izuzetak za statički nastavak pre izvršavanja testova i PGI build-a za 91.7.B. **91.7.B i 91.7.C su implementirane, uz otvorenu verifikaciju izvršavanjem.**

Stranica iznad rezultata drži kontroler lease-a u memoriji taba. Toolbar prikazuje aktivnu komisiju, serversko stanje i vlasnika zauzetog perioda. Acquire je eksplicitan i single-flight. Režim editovanja postaje dostupan posle potvrđenog odgovora i svežeg čitanja izabrane tačke sa odgovarajućom komisijom. Promena tačke pokreće proveru podataka, uz isti period i token. Za promenu meseca ili godine potrebno je prethodno završiti sesiju.

Heartbeat se pokreće na 30 sekundi, sa najviše jednim zahtevom u toku. Lokalni rok se konzervativno računa od slanja zahteva i poslednjeg preostalog vremena koje potvrdi server. Fokus, ponovna vidljivost dokumenta i povratak veze traže potvrdu lease-a. Offline, istek lokalne potvrde i nevažeći lease isključuju editovanje. Kontroler odbacuje zastarele potvrde lease-a i čitanja označena prethodnom revizijom. Cleanup React efekta uklanja osluškivače i tajmere bez slanja release zahteva. Eksplicitni završetak šalje release samo bez draft-a. Nepotvrđeno oslobađanje zadržava token i stari period za ručni ponovni release. Nepotvrđen acquire bez tokena proverava status i zahteva najmanje pet minuta čekanja i svež slobodan status pre nove eksplicitne akcije. Browser koji prekine tab može ostaviti zaključavanje do isteka lease-a.

Dugme „Сачувај измене“ ostaje onemogućeno. Poslovna polja, postojeći izgled rezultata i routing nisu menjani. Zaštita nesačuvanih izmena pri navigaciji pripada 91.7.E. Kontroler ne menja niti odbacuje draft. Dok je prethodni heartbeat zahtev u toku, povratak veze ili fokusa ne pokreće paralelni heartbeat. Istek poslednje potvrde i tada blokira editovanje.

Pripremljeni su Node testovi sa virtuelnim satom i kontrolisanim odgovorima za dvostruki acquire, osvežavanje posle acquire-a, promenu tačke, offline i povratak fokusa, istek potvrde, nepoznat acquire/release, kasne odgovore i StrictMode cleanup. Izvršeni su statički pregled i git diff --check. Node, npm i Go testovi, build, vet, instalacije, serveri i Oracle provere nisu pokretani. Na poslovnom računaru posebno proveriti uspavljivanje taba i prekid veze u stvarnom browseru. 91.7.D zahteva zasebno odobrenje.

## 91.7.D – Poslovne kontrole i lokalne izmene

**Implementirano, izvršavanje testova još nije verifikovano.** Izbor aktivne komisije uređuje se u panelu komisija na nivou događaja. Prazan izbor upisuje NULL, a zatečeni razmak ostaje sirovi original dok korisnik ne izabere novu vrednost. Ostali izbori su read-only. Panel detalja primenjuje postojeću matricu za ZAM, VN i DV, a T4 dozvoljava samo grupna polja. Korekcije prikazuju izvornu, sirovu i efektivnu vrednost i imaju eksplicitan reset na NULL. LOV koristi aktivne vrste odgovarajuće tačke, zadržava zatečeni ID bez automatskog izbora i prikazuje šifru i naziv aktivnih opcija. Trajanje se unosi bez preračunavanja, a tekstualne kontrole primenjuju postojeća UTF-8 pravila. Grupni TEKST ima veći promenljiv editor u panelu detalja. OPIS i TEKST ostaju nezavisni uz upozorenje za ručno usaglašavanje.

Draft živi u stranici iznad prikaza rezultata i vezan je za period, tačku i komisiju. Prikaz se izvodi iz svežeg GET-a i sirovog draft-a bez menjanja GET podataka. Prvi original se zadržava pri refetch-u. Tabela, panel i toolbar pokazuju lokalne promene. Pri isteku lease-a uređivanje se blokira i neposredno pre lokalne izmene, čak i ako tajmer još nije izvršio callback. Postojeći draft ostaje dostupan do eksplicitnog odbacivanja.

Dugme SAVE je onemogućeno. Promena tačke sa draft-om zahteva potvrdu odbacivanja ili ostanak na istoj tački. Mesec i godina su zaključani dok traje sesija. Završetak sesije sa draft-om zahteva prethodno eksplicitno odbacivanje uz potvrdu. Privremeno upozorenje pre reload-a ili zatvaranja taba zavisi od podrške browsera. Sidebar, Back/Forward, odjava i druge SPA navigacije još nemaju zajedničku zaštitu. Taj obuhvat, SAVE i konflikti pripadaju 91.7.E.

Dopunjeni su izolovani testovi za grupni izbor, CLOB i očuvanje sirovog originala, projekciju efektivne vrednosti, reset korekcije, T4 i sinhronu zabranu izmene nakon isteka ili promene konteksta. Statički pregled i git diff --check prošli su. Node, npm i Go testovi, build, vet, instalacije, serveri i Oracle provere nisu pokretani. Faze 91.7.B–D ostaju otvorene za verifikaciju izvršavanjem na poslovnom računaru. 91.7.E zahteva odobrenje.

## Odobrena podela 91.7.E

| Korak | Obim |
| --- | --- |
| 91.7.E.1 | SAVE, konflikti, nepoznat ishod i lokalne potvrde za tačku, period i završetak |
| 91.7.E.2 | Analiza navigacije, routinga, zajedničkog layout-a i odjave |
| 91.7.E.3 | Kompletna zaštita navigacije nakon odobrenja analize |

**91.7.E.1 je implementirana, ali izvršavanje testova još nije verifikovano.** SAVE šalje jedan atomski batch svih lokalnih izmena aktivne tačke, uključujući redove izvan pretrage i trenutne stranice. Pre slanja ponavlja validaciju veličine finalnog UTF-8 JSON-a. Snapshot poslatog draft-a ostaje u memoriji. Dok je zahtev u toku, lokalna promena tačke, perioda, polja i release su blokirani. Postojeći heartbeat može da se završi, a njegova prethodna potvrda se ne primenjuje na SAVE. Nova potvrda čeka završetak slanja. Klijentski rok od dva minuta pokreće otkazivanje čekanja. Oracle upis i dalje može imati nepoznat ishod.

Potvrđeni 200 briše poslati draft, prikazuje brojače ili no-op i ponovo čita podatke bez HTTP keša. Editovanje čeka i sveže podatke i potvrđen lease. Neuspešan GET posle uspešnog SAVE-a prikazuje zaseban status i ručno ponovno čitanje. Konflikt zadržava ceo draft i odvojeno čita stanje baze. Prvi konflikt može se odbaciti ili eksplicitno pripremiti sa svežim originalom. Ostali originali se zadržavaju. Nestali cilj ne može se ponovo pripremiti.

Nepotvrđen ishod čuva draft i prikazuje ID operacije ako je vraćen. Isti batch blokira se u memoriji otvorene forme, nezavisno od redosleda izmena. Poređenje vrednosti nema status potvrde commita. Razrešenje zahteva svež GET, potvrđen lease i eksplicitno odbacivanje ili pripremu drugačijeg draft-a. Ako se lease izgubi, korisnik može eksplicitno pokušati da ga ponovo preuzme za isti period uz zadržavanje draft-a. Nijedna akcija u dijalogu ne šalje SAVE. Lokalni dijalog nudi sačuvaj i nastavi, odbaci i nastavi ili ostani. Planirani release ili prelazak posle SAVE-a sledi samo nakon potvrđenog 200. T1–T4 zadržavaju isti lock pri prelasku unutar perioda.

Pripremljeni su testovi sa kontrolisanim pozivima i virtuelnim satom za uspešan SAVE, no-op, čitanje posle potvrđenog commita, dupli zahtev, heartbeat, timeout, gubitak lease-a, stale odgovor, konfliktni draft, blokadu istog nepoznatog batch-a i lokalne opcije nastavka. Statički pregled i git diff --check prošli su. Node, npm i Go testovi, build, vet, instalacije, razvojni serveri i Oracle provere nisu pokretani. 91.7.B–D takođe čekaju izvršavanje testova. BrowserRouter, zajednički layout i odjava ostaju u postojećem režimu. Sidebar i Back/Forward ostaju predmet odobrenja 91.7.E.2.

## Završena analiza 91.7.E.2 i korekcija 91.7.E.1

Odobren je pravac za 91.7.E.3: samo PGI prelazi na React Router data router uz isti basename, rute i URL-ove i koristi podržani useBlocker. Guard se u zajedničkom layout-u i odjavi uvodi kroz opcione ulaze, uz postojeće podrazumevano ponašanje drugih aplikacija. Kod nepotvrđenog release-a odobrena je eksplicitna akcija „Напусти и сачекај истек“ uz potvrdu. Automatski keepalive release pri gašenju taba je odložen. Pre implementacije dodatno razraditi prinudni gubitak autentifikacije. Storage draft-a i tokena zahteva posebno odobrenje.

Ciljana korekcija 91.7.E.1 označava SAVE HTTP 408 i prekid ili nečitljivo telo odgovora kao nepoznat ishod. Potvrđene, čitljive backend greške zadržavaju postojeću klasifikaciju. Rok od dva minuta i transport bez retry-ja i replay-a ostaju na snazi. Dodati su testovi za 408, abort, nečitljivo telo i poznata odbijanja. Izvršeni su samo statički pregled i git diff --check.

91.7.B–E.1 čekaju izvršavanje testova. 91.7.E.3 je odložena do uspešne osnovne verifikacije na poslovnom računaru i zasebnog odobrenja početka implementacije. [Vodič za verifikaciju](MONTHLY_PREPARATION_FRONTEND_TEST_GUIDE.md)

## Korekcije posle funkcionalnog testiranja 08.12.2026.

Na testiranom frontendu c8a402a prošla su 34 automatska testa i PGI build. Na backendu b46e217 prošli su Go test, build i vet. Na EMSDB19CTEST ZAM je potvrdio read-only, T1–T4, grupni izbor, višeredni SAVE, sirove CLOB vrednosti, optimistički konflikt i atomarnost. Julski fixture tog izvršavanja je očišćen posle devet operacija i 21 istorijskog sloga, uz nula preostalih osnovnih, istorijskih i lock redova.

- F.1 uvodi koordinisan refresh, aditivni access_token_expires_at, preflight pre mutacije i privremeni oporavak heartbeat-a. Heartbeat i SAVE ostaju serijalizovani. Zaštićeni mutation transport šalje svaki zahtev jednom, a nepouzdani 401, 408 i prekinut odgovor obrađuju se konzervativno. Pri ponovnom acquire-u sa draft-om porede se sirove originalne vrednosti prema punim ključevima.
- F.2 razdvaja otkazano PGI čitanje od stvarne greške i čuva odluku o lokalnoj promeni filtera do ishoda operacije. Pokriće globalne navigacije i odjave pripada E.3.
- F.3 je odluka da se zadrži lease od pet minuta, heartbeat na 30 sekundi i konzervativni server-derived rok. Izmene Oracle paketa i DDL nisu potrebni.
- F.4 smešta izbor, LOV i trajanje u tabelu, razdvaja stavku od događaja u detaljima, dorađuje status, akcije i dijaloge i prikazuje toast na potvrđen SAVE.
- F.5 definiše objedinjenu verifikaciju 09.12.2026. prema vodiču MONTHLY_PREPARATION_FRONTEND_TEST_GUIDE.md. Korekcije još zahtevaju funkcionalnu proveru sa novim namenskim fixture-om, proveru istorije i čisto završno stanje.

91.7.E.3 je odložena do regresije i razrade zaštite draft-a pri prinudnom gubitku autentifikacije. 91.7 ostaje otvorena.

## Nastavak posle 09.12.2026.

DEF-05 je ručno korigovan u 5341a2f. Tri paralelna GET odgovora 401 koristila su jedan refresh i završila sa 200. Dodata je regresija za pojedinačni i paralelni 401, zakašnjeli 401, deljenje refresh-a s preflight-om, otkazivanje jednog GET-a, neuspešnu obnovu i odsustvo replay-a PGI mutacija.

DEF-06 ostaje otvoren. T1 mora imati granicu do 24 sata, uz odluku za tačno 24:00. Maksimum T2 čeka potvrdu. Frontend isPreparationEditValue i backend validPreparationSaveValue trenutno proveravaju format, raspon minuta ili sati i limit od osam bajtova. Pri usvajanju pravila testirati 23:59, 24:00, 24:01 i 25:59 za T1, vrednosti oko buduće granice T2, 00:59/00:60 za T1/T2, 00:23/00:24 i 12345:23/123456:23 za T3, i NULL reset. U ovom ciklusu promenjene su samo poruke, uz ista tehnička pravila.

Za nepoznat SAVE/RELEASE predložen je jednokratni lokalni interceptor iz vodiča. Implementacija čeka odobrenje. 91.7 ostaje otvorena, a E.3 odložena.

## DEF-06 i UI-07–13, 10.12.2026.

Usvojena validacija novih korekcija je T1 HH:MM sa tačno dve ASCII cifre po segmentu, do 24:00 uključivo, T2 HH:MM sa minutima 00–59 bez dodatne granice sati i T3 DD:HH sa satima 00–23 bez dodatne granice dana. Tehnički limit je osam bajtova. T2 29:57 je potvrđen na istorijskim podacima. NULL i dalje poništava korekciju. Sirovi originali i istorijski redovi ostaju dostupni.

UI promene su lokalne za mesečnu pripremu. Nepotvrđeni SAVE i RELEASE imaju crvenu podebljanu poruku u obe teme. Polja imaju konstantnu debljinu ivice i plavi ili crveni focus box-shadow prema validnosti polja. Rezervisan je prostor za skrol u unutrašnjim panelima, a kompaktni editor ima ograničen uticaj na računanje širine kolone. Uspeh stabilizacije na poslovnoj reprodukciji UI-13 ostaje za proveru 11.12.2026.

Funkcionalni rezultati A–D i spisak nastavka su u vodiču. Lease, heartbeat i status E.3 ostaju isti.

## 91.7.G.1 — Налази и предлог после провера 09–11.12.2026.

Ово је анализа за одобравање. Имплементација UI13, UI14, TEST01 и TEST02 припада G.2. Резултати тестирања и план циљане регресије су у MONTHLY_PREPARATION_FRONTEND_TEST_GUIDE.md. Локално корисничко упутство остаје радни примерак 0.9.

### UI13 и UI14

Трака команди у MonthlyPreparationEditToolbar.jsx прелама статус, број локалних промена и дугмад у истом flex реду. Бројач и одбацивање се додају/уклањају, а MonthlyPreparation.jsx уклања претходну потврду кад настане нови нацрт и условно приказује обавештења. Промена статуса или висине ових блокова може померити дугме између pointerdown и click. То је пут за проверу, а узрок конкретног изгубљеног клика остаје отворен. Фокус стил сам по себи користи ивицу исте дебљине и box-shadow. Кључ приказа резултата зависи од периода, тачке, величине странице и претраге, а кључ реда од идентитета догађаја или ставке. Сам фокус не мења те кључеве. При прелазима у доступности уређивања, условно приказани едитори се ипак могу уклонити.

UI14 је локализован у CorrectionEditor. Порука за неважеће трајање је обичан елемент у току табеле, па њено уметање мења допринос висини реда. Предлаже се неинтерактивна порука у локалном React порталу, позиционирана уз поље, ван контејнера који скролује. Поставити је испод или изнад поља зависно од простора, уз ограничење на видљив прозор и ажурирање на скрол, resize и промену геометрије. Склонити је када поље више није видљиво, вредност постане исправна или едитор нестане. Задржати aria-invalid и везу поруке са пољем преко aria-describedby, без преузимања фокуса. Порука је доступна и при фокусу тастатуром. Задржати црвени фокус грешке, плави фокус важећег уноса и постојећу блокаду SAVE-а. Правила трајања се не мењају.

Покушај приказа целе PGI странице у headless Chromium-у преко локалног Vite-а и синтетичких одговора није достигао стање са доступним дугметом „Започни измене“. Стога нема мерења геометрије ни потврђене репродукције изгубљеног клика из тог покушаја. Први корак пре UI13 измене је оспособити mock учитавање и забележити траг на постојећем коду.

За UI13 прво снимити pointerdown, mousedown, focusin/focusout, pointerup и click, активни елемент, елемент испод координата показивача, геометрију дугмета и панела, scrollTop/scrollLeft и редослед статусних промена. Користити целу страницу са синтетичким одговорима и без бележења садржаја захтева. Контролисати одвојено фокус без измене, настанак прве измене, нестанак старе потврде, конфликт и обнову пријаве. Ако се потврди померање траке, раздвојити стабилну групу акција од променљивог статуса, резервисати места за условне команде и бројач и дефинисати прелом по ширини прозора. За промену висине обавештења проверити стабилан простор за статус пре одлуке о измени. Код потврђеног скрола или уклањања едитора кориговати само тај пут, уз очувано довођење невидљивог поља у приказ. Без глобалног спречавања blur-а, ручног синтетичког click-а или измене пословних услова.

Предложени фронтенд фајлови за G.2 су MonthlyPreparationDetails.jsx, локални модул за поруку валидације, MonthlyPreparationEditToolbar.jsx и MonthlyPreparation.jsx ако траг потврди њихов утицај. MonthlyPreparationTable.jsx мењати само ако мерење покаже потребу. Додати тест целе странице са локалним mock одговорима и без Oracle-а.

### TEST01 — manifest додатних профила

Предлог је опциона, одвојено одобрена листа изузетака која за сваки конкретан UUID садржи пар период/RUN_ID и тачан тројни идентитет ID_USER/ID_KOR/ID_S_KOM. Одобрење на нивоу једне операције не проширује трајну листу профила. Листу попуњавати на основу независно прегледане историје и чувати уз постојећи manifest. Провера треба да одбије дупликате, непотпуне и неупотребљене ставке, UUID ван одобреног списка и неслагање аутора, периода или RUN_ID-а. Празна листа задржава досадашњу политику. Унапред одобрени профили Go тестова остају независна заштита.

У G.2 потенцијално мењати fixture.sql, cleanup.sql и остале wrapper-е само колико захтева заједнички bind интерфејс, README.md и проверу одобреног идентитета у будућем audit поступку. audit-cleanup.sql је везан за стари конкретан аудит и задржава се као историјски запис. За нови аудит користити исти формат доказа, без преузимања старих UUID-јева. Покрити позитиван изузетак, погрешан UUID, погрешну тројку, други RUN_ID, дупликат, непознат запис и атомски rollback. Задржати идентификацију базе/сесије, потврду, власништво, manifest кључева и операција, WEB/U, одсуство lock-а, проверу пре брисања и независни POSTCHECK.

### TEST02 — предложени датуми T3 за будући fixture

Времена датума извештаја и групни кључеви остају исти. Предложене вредности су целобројни интервали ради јасних DC очекивања. Отворене ставке имају празан крај.

| Ставка / група | Датум извештаја | Почетак | Крај или граница прорачуна | Оч. трајање | Приказ |
|---|---|---|---|---|---|
| 4 / 93 | 15.07.2099. 08:12:03 | 14.07.2099. 05:04 | Крај 15.07.2099. 07:04 | 01:02 | Да |
| 5 / 94 | 31.07.2099. 08:12:04 | 30.07.2099. 00:00 | Празан крај, прорачун до 01.08.2099. 00:00 | 02:00 | Да |
| 6 / 95 | 20.07.2099. 08:12:05 | 19.07.2099. 00:00 | Празан крај, прорачун до 21.07.2099. 00:00 | 02:00 | Не |

За јун 2099. ставке 4 и 6 имају исте дане и времена у јуну. Ставка 5 има датум извештаја 30.06.2099. 08:12:04, почетак 29.06.2099. 00:00 и границу 01.07.2099. 00:00. Иста трајања и видљивост важе за оба месеца.

У G.2 у fixture.sql дефинисати почетак, крај и очекивани DC за сваки слот, а до потврде у бази третирати табелу као очекивање. За нови CREATE израчунати DC постојећом функцијом и пре commit-а проверити очекиване вредности. Manifest и RECOVER морају давати нови VREPOC, а resolve_owned и Go ReadManifest морају га користити за проверу власништва. Прегледати fixture_test.go, Oracle интеграционе тестове и README.md ради зависности од датума/трајања. Кључеви, 6/7 основних редова, T3 2/2 видљивих, T4 и сва CLOB стања остају исти. Историјски manifest-и нису за коришћење над новим fixture-ом.

### 91.7.G.2 — циљане корекције

Команде су у одвојеном реду са резервисаним местима за дугмад. Бројач локалних измена је стално присутан, а општа порука о валидацији користи резервисано место у статусном реду. Појединачна порука трајања је доступна преко aria-describedby и приказује се изван табеле, поред поља. UI13 остаје отворен за ручну потврду изгубљеног клика на пословном рачунару.

У локалној Chromium репродукцији прва неважећа измена померила је табелу за око 24 px због опште поруке у току странице. Премештање поруке у резервисано место уклонило је тај помак у репродукованом сценарију. Уклоњен је и утицај поруке трајања на димензије ћелије. Узрок изгубљеног клика из стварног радног окружења није потврђен.

### 91.7.G.3 — toolbar и поновна потврда lease-а

На радном рачунару 14.12.2026. потврђени су први клик у редовном раду и UI14 за VN/DV, T1–T3, у обе теме. Повремени помак при повратку из TOAD-а и при завршетку рада остао је отворен. Chromium са задржаним heartbeat одговором потврдио је уклањање едитора током поновне провере у G.2. G.3 задржава монтиране контроле само током привремене неизвесности за већ учитани период, комисију и тачку. Нативни disabled и постојеће провере измене и SAVE-а блокирају унос и упис. Команде су у једном преломивом реду, са засебним статусом испод. Стварни Alt+Tab и први SAVE после конфликта били су заказани за пословну потврду.

### 91.7.G.3 — завршена 15.12.2026.

Практична верификација је потврдила UI13 28/28, DV UI14 21/21, UI15 6/6 и први експлицитни SAVE после конфликта 9/9. Померање при повратку из TOAD-а није репродуковано у провереним сценаријима. VN се ослања на практичну проверу од 14.12.2026. и аутоматизовану регресију. TEST01 6.2.9 и позитивни CHECK_PURGE су PASS. TEST02 је потврђен за оба месеца, а оба fixture-а су CLEANED AND VERIFIED. Детаљи и ограничења су у [завршном запису тестног водича](MONTHLY_PREPARATION_FRONTEND_TEST_GUIDE.md#g3--završni-zapis-praktične-verifikacije-15122026). E.3 чека посебно одобрење.

## 91.7.E.3.3.A – Navigaciona zaštita PGI, 15.12.2026.

Istorijski presek pre revizije A.1 i korekcija A.2. Aktuelni tok je opisan na kraju dokumenta. A29 ima otvoren FAIL pri prekidu veze pre HTTP zaglavlja. E.3.3.A nije prihvaćena. E.3.3.B nije započeta. [Provere i ograničenja](MONTHLY_PREPARATION_FRONTEND_TEST_GUIDE.md#e33a--navigaciona-zaštita-pgi).

PGI koristi jednu instancu createBrowserRouter sa basename-om `/pogonski-izvestaj`. Workspace registruje useBlocker. Pretplata na router pamti originalne proceed/reset funkcije prvog blokiranog prelaza pre grupisanja React rendera. Koordinator prihvata samo jednu nameru (router, portal, logout) i proverava identitet namere pri odustajanju i završetku. POP koristi izvornu istoriju. Oba portal linka zadržavaju href i uobičajeno otvaranje u drugom tabu. Zajedničke komponente primaju opcione handlere. Ostali routeri i useLogout ostaju nepromenjeni.

MonthlyPreparation koristi postojeći dijalog, draft, SAVE, conflict i recovery tok. Lokalne promene perioda i tačke i dalje koriste requestAction i continueWith. Za izlazak iz dokumenta ili rute nastavak prati stanje kontrolera do review. Čeka se aktivni ACQUIRE, SAVE ili RELEASE. Nepoznat ACQUIRE i uncertain koriste postojeću proveru. Verifying, editing i lost bez draft-a završavaju se kroz finish. Kod izgubljenog lease-a korisnik može ostati i pokrenuti recovery ili odbaciti draft. Konflikt zadržava nameru bez ponovnog SAVE-a. Nepoznat SAVE zahteva eksplicitno razrešenje. Native beforeunload ostaje aktivan dok postoji draft, SAVE u toku ili nepoznat SAVE. Zatvaranje i osvežavanje ne šalju RELEASE niti garantuju očuvanje memorijskih izmena.

Kod release_unconfirmed korisnik može ostati, ponovo pročitati status bez ponavljanja RELEASE-a ili potvrditi odlazak uz upozorenje o mogućem zaključavanju do isteka. Kontroler proverava potvrdu, draft i stanje mutacija, uklanja lokalni lease i tajmere i zadržava oznaku nepotvrđenog ishoda. Postojeći intervali su 30 s i 5 min.

Posle razrešenja sesije eksplicitna odjava uklanja poslovni prikaz, zaustavlja nove obnove u ovoj PGI instanci i čeka aktivnu obnovu. Posle 15 s čekanja bez završetka ostaje nepotvrđena i ne šalje POST. Direktna provera korisnika ne obnavlja token. Ni 401 ni neuspešno čitanje korisnika ne dokazuju odjavu i ne sprečavaju zahtev za brisanje kolačića. Transport poziva POST /users/logout jednom po odluci. Ako nema potvrde, direktni GET /users/logout-status koristi credentials include i cache no-store. Provera se može ponoviti bez POST-a. session_present dozvoljava novu eksplicitnu odluku. Nepouzdana obnova sprečava potvrdu. Po potvrdi briše se keš PGI dokumenta i otvara prijava.

O-2 opisuje kolačiće konkretnog zahteva. Rizik naknadnog refresh-a iz drugog taba i provera produkcijskih HTTPS atributa ostaju otvoreni. Nema globalne revokacije, međutabovske koordinacije, trajnog draft-a ili oporavka autentifikacije iz E.3.3.B.

## 91.7.E.3.3.A.2 – Korekcije posle revizije A.1

Tehnička revizija E.3.3.A.1 je završena i prihvaćena. Korekcije E.3.3.A.2 su implementirane i lokalno automatizovano verifikovane. Prihvaćene su implementacija i lokalna automatizovana verifikacija E.3.3.A. Na poslovnom računaru 21.12.2026. izvršen je 21 planirani test. Svi su funkcionalno uspešni. Prijavljen je UI-16. Predstoji ciljana praktična regresija. Faza E.3.3.A nije formalno zatvorena. E.3.3.B nije započeta.

Važi sledeći tok umesto prethodnog opisa direktne provere korisnika i čišćenja tek po potvrdi. [Merenja i praktična provera](MONTHLY_PREPARATION_FRONTEND_TEST_GUIDE.md#e33a2).

- K-01. A.1 je pokazala da boolean neuspeh obnove može trajno blokirati i signed_out. PGI čuva ishod prethodne obnove odvojeno od boolean ugovora refreshAccess. Po ulasku u terminalni tok zaustavlja nove obnove u ovom dokumentu.
- K-02. Posle odluke o draft-u, razrešenja SAVE-a i završetka edit sesije nema GET get_user_by_token. Javni logout briše oba kolačića bez prethodne autentifikacije. Nepoznat odgovor na POST vodi samo na GET /users/logout-status. Ponovni POST zahteva session_present i novu eksplicitnu odluku uz pouzdano završenu obnovu.
- K-03. U A.1 prethodni podaci bili su dostupni kroz razvojni panel. PGI sada uklanja poslovno stablo, dijaloge i AppUtilities, zatim otkazuje upite i čisti QueryClient pre slanja odjave. Transport blokira nove poslovne zahteve. Referenca na obnovu i provera ishoda ostaju izvan keša. Ostani pre terminalnog prelaska čuva sesiju i draft. Ostale aplikacije koriste podrazumevane AppProviders i logout.
- K-04. Lokalna odluka više ne može biti zamenjena spoljnom. Isti koordinator čuva prvu nameru do završetka ili odustajanja za period, tačku, router uključujući POP, oba portal linka i odjavu. Odbijene namere se ne izvršavaju naknadno. REV-03 ostaje sa proverom statusa, ručnim RELEASE kroz toolbar posle Ostani i uslovnim lokalnim napuštanjem.
- K-05. A.1 je razdvojila jedan fetch i CDP događaj od transportnog ponavljanja na prethodno korišćenim vezama. A29.1–5 proveravaju aplikativnu odluku, odsustvo automatskog ponavljanja, GET bez obnove, poslovni efekat i izolaciju podataka. Broj prijema se meri bez fiksne očekivane vrednosti.

| Prethodna obnova | Postupak PGI |
| --- | --- |
| Nema aktivne | Jedan POST. |
| Aktivna | Čekati. Posle 15 s ostati u čekanju bez POST-a i bez povratka u aplikaciju. Ponovna provera prati istu obnovu. |
| Uspeh, odbijanje 401, serverska greška 5xx ili drugi primljeni HTTP neuspeh | Pre isteka čekanja jedan POST. Posle isteka korisnik pokreće GET. signed_out završava odjavu, session_present omogućava eksplicitnu odjavu. |
| Nepouzdan transport | Ni završetak Promise-a ni trenutni presek kolačića ne isključuju zakasneli odgovor. Dozvoljena je ponovna GET provera bez potvrđivanja odjave ili POST-a. Zatvoriti sve TIS tabove i zasebno proveriti sesiju na portalu. To nije garancija opoziva. |

### Otvoreni rizici pre produkcije

1. Zakasneli refresh može vratiti prethodnu sesiju. Ostaje otvoreno do zasebne analize i odluke.
2. Zakasneli logout može obrisati kolačiće novije sesije. Ostaje otvoreno do zasebne analize i odluke.
3. Transportno ponavljanje POST-a potvrđeno je lokalno na HTTP i HTTPS preko HTTP/1.1.
4. Produkcijski HTTP/2, HTTP/3 i reverse proxy nisu provereni.
5. Stvarni produkcijski atributi kolačića nisu potvrđeni.
6. Praktična regresija ostalih TIS aplikacija predstoji.
7. Veoma brze kombinacije Back/Forward zahtevaju dodatnu praktičnu proveru.

Zaštita je lokalna za PGI dokument. Nema globalne revokacije ili koordinacije tabova. E.3.3.B i E.3.4 nisu započete.

## E.3.3.A – stanje 21.12.2026.

Na poslovnom računaru potvrđeni su izbori za nesačuvane izmene, brze konkurentne navigacije, odjava i oporavak kod nepotvrđenog RELEASE-a (C i D). U scenariju C provereni su i prestanak heartbeat-a i istek posle napuštanja ili nastavka odjave. [Praktični zapis i preostali testovi](MONTHLY_PREPARATION_FRONTEND_TEST_GUIDE.md#ui-16) razdvajaju poslovne dokaze od lokalne simulacije.

UI-16 je povremeno zahtevao drugi klik po povratku fokusa. U lokalnoj reprodukciji ponovna potvrda zaključavanja privremeno uklanja mogućnost čuvanja. Uklanjanje samog dugmeta pomeralo je susedne akcije i prekidalo započet klik. U dijalogu za napuštanje dugme sada ostaje montirano i koristi disabled prema postojećim dozvoljenim akcijama. Bez promene kontrolera, autorizacije, provere zaključavanja, koordinatora ili pravila mutacija.

R01–R07 ostaju otvoreni. Za R07 potvrđene su brze navigacione akcije u testiranom obimu. Nema posebnog zapisa o svim kombinacijama Back/Forward. Jedan vidljiv LOGOUT 200 ne dokazuje broj fizičkih prijema niti pokriva zakasnele odgovore. A29.4 ostaje statička ocena ponovljenog izvršavanja za isti kontekst, A36 ostaje ograničen na zajedničke komponente, transport i buildove. Za formalno zatvaranje predlažu se ciljani poslovni testovi iz vodiča, pregled nalaza i izričito odobrenje.

## E.3.3.A – završena i prihvaćena 22.12.2026.

**UI-16 je otklonjena i automatizovano i praktično verifikovana.** Poslovni ciklusi su prošli 21/21 (21.12.) i 5/5 (22.12.). Ranije odobrena automatizacija je 70/70 Node i interceptor, 24/24 Chromium i 5/5 produkcijskih buildova. Testovi nisu ponavljani 22.12. [Završni praktični zapis](MONTHLY_PREPARATION_FRONTEND_TEST_GUIDE.md#e33a--završna-praktična-verifikacija-ui-16-22122026)

R01–R07 ostaju otvoreni. Za R07 potvrđeni su Back/Forward i očuvanje prvog odredišta uz konkurentnu Back akciju. Zatvaranje rizika i dalje zahteva PRE-03, uključujući višestruko brzo smenjivanje u oba smera i proveru indeksa i prvog cilja pri odustajanju i nastavku. Ostaju ograničenja A29.4 i A36, kao i provere kasnih refresh i logout odgovora, transportnog ponavljanja, produkcijskog HTTPS-a, proxy-ja, HTTP/2 i HTTP/3 i praktične regresije drugih TIS aplikacija.

E.3.3.B je sledeća planirana faza i nije započeta. E.3.4 nije započeta. Tačka 91.7 ostaje otvorena. Zatvaranje A odnosi se na verifikovani obim i ne odobrava produkcijsko puštanje.

## E.3.3.B — zaštita tokom prekida prijave

PGI priprema koristi posebnu granicu pristupa i sveže potvrđuje centralnog korisnika, aktivni profil i komisiju. Dok je provera nepouzdana, draft i stanje operacija ostaju u memoriji, poslovni prikaz i dijalozi su sklonjeni, a upiti i heartbeat pauzirani. Pre povratka mogućnosti upisa proverava se isti identitet i potvrđuje lease. Istek vodi na eksplicitno ponovno preuzimanje i proveru originala. Definitivni gubitak ili promena identiteta uklanjaju prethodnu stranicu i keš. Ranije poslate mutacije mogu završiti i tokom prekida. Njihov odgovor ili postojeći tok oporavka određuje status operacije.

Provera svežeg identiteta je dodatni korak pre slanja PGI mutacije i pre prihvatanja poslovnog GET odgovora. Ponovljeni GET iz zajedničkog klijenta za pripremu zamenjen je proverom i ponovnim aktiviranjem upita nakon oporavka. Ostale aplikacije koriste zajednički klijent. Uloga, profil i komisija potvrđuju se klijentskim pozivima, dok serverske provere ostaju merodavne za pojedinačan zahtev. Uzastopni klijentski pozivi nemaju atomsku vezu sa kolačićima koje drugi tab može promeniti između zahteva. Postojeća ograničenja A29.4, A36, PRE-03 i R01–R07 ostaju evidentirana.

Kontrolisana reprodukcija A → B → A dovela je do obaveznog serverskog vezivanja poslovnih zahteva. Klijent uz poslovni zahtev šalje `X-PGI-Preparation-Identity: ID_USER:ID_KOR:ID_S_KOM` iz konteksta operacije. Endpoint za komisije služi inicijalnoj proveri i oglašava `identityBindingVersion: 1`. Odgovor `409 preparation_identity_mismatch` odmah zaključava prikaz i pokreće svežu proveru, bez ponavljanja odbijene mutacije. Klijent odbija rad sa backendom koji ne oglašava ugovor. RELEASE poredi centralnog vlasnika uz period i token, bez zahteva za aktivnim PGI profilom. Vodič sadrži rezultate B01–B40 i postupak koordinisanog uvođenja.

E.3.3.B čeka pregled i praktičnu verifikaciju. Tačka 91.7 ostaje otvorena.

### Poslovna verifikacija 23.12.2026.

Na frontendu `9513817` i backendu `786ac7c` prošli su Go test, build, vet i git diff --check, Node 80/80, Chromium i interceptor 59/59 i produkcijski buildovi 5/5. Praktično su potvrđeni privremeni prekid i oporavak uz očuvane izmene, istek i ponovno sticanje lease-a, konflikt sa simuliranom Forms izmenom, izolacija pri promeni korisnika, nepoznati ishodi SAVE i RELEASE A–D i kontrolisana odjava uz čuvanje. Portal, DDN i Rad zaštite prošli su u testiranom obimu.

Julski fixture `2099-07 / 20261221122515` zadržan je za dalji rad. Za stavku `1113002` potvrđena su četiri nova istorijska sloga (302–305), ukupno 11 istorijskih slogova, poslednji ID 305 i 0 lock slogova. Pre sledećeg upisa snimiti početni inventar. Čišćenje je odloženo.

R01–R07, A29.4 i preostali obim A36 ostaju evidentirani. Praktični prolaz dopunjuje R06. Zadržati PRE-01 za zakasnele refresh/logout odgovore, PRE-02 za ciljani HTTPS/proxy, kolačiće i transportnu isporuku, i PRE-03 za brzo Back/Forward ponašanje. Simulirani ABA, pomeranje sata i provera accessibility stabla evidentiraju se zajedno sa ograničenjima u vodiču, odvojeno od stvarnih provera. REG-02 ostaje otvoren sa predlogom korekcije samo za Šeme.

Vizuelne korekcije pripreme čuvaju postojeće auth, lease, SAVE i navigacione tokove. Poslovni rezultati iznad važe za testirane commitove. Vizuelna provera posle novih izmena, odluke o R01–R07 i formalno zatvaranje 91.7 ostaju otvoreni.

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

## Formalno zatvaranje 28.12.2026.

Na osnovu korisničkog odobrenja, faze **91.7 – editovanje mesečne pripreme** i **91.8 – pregled istorije izmena** formalno su završene 28.12.2026. u odobrenom obimu. Preostale pretprodukcijske provere, PDF autorizacija i mesečni izveštaj po komisijama ostaju zasebne aktivnosti. Zadržani testni fixture ostaje sačuvan.
