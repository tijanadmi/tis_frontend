# Zbirni pregled izmena — predlog za odobrenje

Samostalno proširenje nakon osnovne produkcije. Read-only, postojeća serverska autorizacija i identity binding, bez lock-a. Period, tačka T1–T4 i izabrana komisija; server određuje dostupne grupe iz istog skupa kao mesečni izveštaj. Konačnu definiciju skupa usaglasiti pre implementacije.

Prikaz grupnog ključa koristi poslovno zaglavlje i pune podatke događaja, grupne WEB izmene prikazati jednom. Ispod svake fizičke stavke prikazati poslovne podatke i njenu istoriju grupisanu po ID_OPERACIJE, najnovije prvo, sa datumom, autorom, komisijom i poslovnim nazivom polja. T4 samo događaj. Raw NULL/razmak/EMPTY_CLOB očuvati, nazive vrste događaja razrešiti iz šifarnika. Ne duplicirati grupnu istoriju po stavkama.

Paginacija po celim događajima (predlog 10–20), istorija po celim operacijama i deterministički sekundarni ključ. Dugi CLOB sažetak i otvaranje celog para na zahtev; PDF obuhvata odobren izabrani skup, sa punim vrednostima i jasno označenim prelomima. Predlog generisanja PDF server-side uz autorizaciju i ograničenje opterećenja koje prijavljuje grešku, bez tihog skraćivanja. Preuzimanje PDF mora poštovati isto pravo pristupa i ne sme otkriti sadržaj drugih događaja.

Odluka korisnika: (A) samo WEB izmene koje je izvršila izabrana komisija ili (B) sve WEB izmene nad događajima koje je izabrana komisija označila. Prednost B je kompletan pregled međukomisijskih promena, A daje fokus na rad konkretne komisije. Dodatno usaglasiti da li izveštaj uključuje označene događaje bez istorije i da li PDF prikazuje trenutno stanje ili snimak stanja u trenutku generisanja. Nema implementacije do odobrenja.

## Predlog ugovora i realizacije

1. GET /mesecni/priprema/zbirna-istorija?year=...&month=...&tipd=...&komisija=...&cursor=...
   Vraća period, komisiju, tačku, operacije po događaju i stavci, poslovno zaglavlje, broj događaja/stavki i sledeći kursor. Za svaki fizički red vratiti stabilan string identifikator interno, a korisniku prikazati poslovne podatke. Obuhvat komisija A/B definisati tek nakon odluke.
2. GET /mesecni/priprema/zbirna-istorija/vrednosti za tačan autorizovani istorijski slog, uz postojeće pravilo punog ključa. Ponovno koristiti postojeći endpoint istorijskih vrednosti gde njegov kontekst odgovara.
3. PDF izvoz za isti potvrđeni skup, server obavlja autorizovanu projekciju i generisanje PDF-a, bez preuzimanja novog lock-a. Predlog kursor po redosledu punog ključa događaja, per-event prikaz istorije po ID_OPERACIJE.Ne snimati token niti istorijski CLOB u aplikativne logove.
4. UI ponovo koristi poslovno zaglavlje, komponente poređenja starih/novih vrednosti i pristupačne tabularne stilove. Stranica/dijalog ne menja postojeće lokalne izmene. Zaseban query namespace i odbacivanje rezultata prethodnog identiteta.
5. Testovi: autorizacija i promena identiteta, grupe sa više stavki, T4, izbor komisije A/B, istorija više autora, NULL/razmak/prazan i 4000+ CLOB, stabilno straničenje, bez dupliranja grupnih izmena, PDF sadržaj u skladu sa ekranom i odsustvo mutacija.

Otvorena odluka je i da li je dozvoljeno izabrati bilo koju komisiju za zbirni pregled ili samo aktivnu komisiju. Po usvojenim pravima pojedinačne istorije dozvoljeno je čitanje svih komisija dostupnog događaja; konkretan filter zbirnog pregleda treba poslovno potvrditi. Uslov za razvoj su potvrđen obuhvat, stvarni SQL izvori mesečnog izveštaja i jasna semantika broja događaja i fizičkih stavki.
