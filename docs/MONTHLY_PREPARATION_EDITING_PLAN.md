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
