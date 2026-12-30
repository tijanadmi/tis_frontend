# Zbirni pregled WEB istorije mesečnog izveštaja

## Ulaz i navigacija

Na mesečnom dashboardu dugme „Историја измена“ otvara `/mesecni/istorija` u okviru PGI aplikacije. Primer lokalne putanje je `/pogonski-izvestaj/mesecni/istorija?month=7&year=2099&komisija=4&tipd=0`. Godina 2099 je dostupna u razvojnom režimu sa `VITE_PGI_TEST_YEAR_2099=1`. Produkcija koristi postojeće ograničenje godine.

Početna tačka je „Све тачке“. Mesec, godina, komisija i tačka se čitaju iz URL-a. „Назад“ otvara mesečni dashboard uz trenutno izabran period i komisiju. Bočni meni ostaje isti.

## Tabelarni prikaz

Za kompletan prikaz potreban je backend koji vraća `stavke[].red` i `zaglavlje.opis`. Tabele koriste postojeće komponente MonthT1Row–MonthT4Row i fiksirana zaglavlja. Strelice uz oznaku trenutna / ukupno menjaju stranicu od najviše 20 celih događaja. Redni brojevi nastavljaju se po tački preko granica stranica.

Ispod svake stavke prikazuju se samo izmene povezane njenim fizičkim ključem. Ispod poslednje stavke slede zajednički opis i grupne izmene. T4 prikazuje red događaja, opis i grupne izmene. Tehnički ključevi ostaju van prikaza. Vreme izmene koristi `dd.MM.yyyy HH:mm:ss` u zoni Europe/Belgrade.

## Podaci

- `GET /mesecni/istorija` prima month, year, komisija, tipd i opcioni cursor. Brojači totalGroups i groupsWithHistory odnose se na sve vidljive događaje pre kursora. Prazan rezultat ima prazan niz dogadjaji. HTTP greška prikazuje poruku i dugme za novi pokušaj.
- Server bira do 20 celih događaja po stranici. Klijent čuva prethodne kursore samo tokom prikaza istih filtera. Promena filtera resetuje stranicu. Unutar svake stranice događaji su grupisani po T1–T4 uz očuvani redosled servera i pun ključ datizv, tipd, id1. Tačka može da se ponovi na sledećoj stranici.
- Komisija filtrira izbor događaja. Istorija obuhvata sve WEB operacije za dostupne grupe i stavke, od najnovije ka najstarijoj. Vreme je prikazano u Europe/Belgrade. T4 ima samo zaglavlje. Prazan niz operacije prikazuje „Нема евидентираних WEB измена“.
- Kratke vrednosti su odmah dostupne. Za ucitano=false dugme „Учитај пуне вредности“ poziva `GET /mesecni/istorija/vrednosti` sa istim filterima, datizv, eventTipd, id1, obuhvat, idIstorije i idPiDd samo za stavku. Identifikatori ostaju stringovi. Kolone prethodne i nove vrednosti razlikuju NULL, prazan tekst i razmake.
- PreparationAccessBoundary i readAuthorized zahtevaju profil pripreme i X-PGI-Preparation-Identity. Ključ upita uključuje identitet, generaciju i sve parametre. Promena prikaza prekida napuštene zahteve. Povratak fokusa proverava identitet. Greška liste se prikazuje odvojeno od praznog rezultata. Ekran ne otvara sesiju uređivanja i ne šalje lock, heartbeat, release ili SAVE.

## Izabrane komisije i broj stavke

Posle dopune backend grane feature/pgi-monthly-history-report, odgovor liste sadrži i sledeća dva polja.

| Polje | Izvor i oblik | Ponašanje dok polje nedostaje |
| --- | --- | --- |
| `dogadjaji[].zaglavlje.izabraneKomisije` | Niz šifara kao stringovi, npr. `["2","4"]`. Za pun ključ prikazuju se sve šifre sa KOM1–KOM8 jednakim 1 iz pripremnog pogleda, nezavisno od aktivnog filtera. Na primer, uz filter DV izbor ZAM i DV ostaje vidljiv. | Izbor se ne prikazuje. Autor operacije i istorijske promene KOM polja ne određuju sadašnje stanje. |
| `dogadjaji[].stavke[].id2` | Decimalni string ili null iz ID2 vidljive fizičke stavke PI_MM_PRIP_V. | Za NULL ili odsutno polje kolona DOG BR2 ostaje prazna. |

Oba polja su deo postojećeg SELECT upita liste. ID2 se prikazuje kao tekst bez numeričke konverzije. Veza sa izmenama i detaljem uvek koristi idPiDd. Za jul 2099 uporediti prikaz istog događaja uz filtere svih komisija i DV, uključujući sve izabrane komisije i ID2 za svaku vidljivu stavku.

## Provera

Za tabelarni prikaz prošlo je 106 Node testova, Chromium scenario sa simuliranim API-jem u obe teme i produkcijski PGI build. Windows Application Control (WAC) blokirao je deo završne Go regresije. Provera proširene projekcije na EMSDB19CTEST ostaje otvorena. Uporediti redove T1–T4 sa mesečnim izveštajem, trajanja i vrste po komisiji, opis poslednje stavke i pripadnost izmena.

Iz korena frontend repozitorijuma u PowerShell-u

~~~powershell
node --test "apps/pogonski-izvestaj/src/**/*.test.js"
$env:PGI_TEST_BROWSER = "C:/Program Files/Google/Chrome/Application/chrome.exe"
node --test --test-name-pattern="PGI monthly history report" tools/preparation-interceptor/monthlyPreparationUI.browser.test.mjs
npm.cmd run build --workspace @tis/pogonski-izvestaj
~~~

Chromium koristi lokalni simulirani API. Proverava filtere i povratak, grupisanje, brojače, listanje kursora u oba smera, razliku između praznog odgovora i greške, dugačak CLOB, obe teme, kašnjenje odgovora i promenu identiteta.

Prema dostavljenoj proveri backend servisa na EMSDB19CTEST za jul 2099, prošli su svih sedam Go paketa, build i vet. Za sve komisije evidentirana su 4 događaja i 22 operacije, za DV 3 događaja uz potpunu istoriju. Pročitane su vrednosti dužine 4413 i 4435. Pogrešan ključ je vratio 404, prazan rezultat 200. U integrisanoj proveri ekrana ponoviti ove slučajeve i posebno potvrditi oba brojača za prazan rezultat. To ostaje otvoreno na stvarnom servisu.
