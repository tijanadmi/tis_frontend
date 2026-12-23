# TIS frontend i Pogonski izveštaj

## Postojeća implementacija

### Arhitektura i biblioteke

| Oblast | Implementacija i izvor |
| --- | --- |
| Organizacija | npm workspaces obuhvataju aplikacije u `apps/` i deljene module u `packages/`. Portal, Dispečerski dnevnik, Pogonski izveštaj, Rad zaštite i Šeme imaju zasebne ulaze i Vite skripte. Pregled komandi je u `README.md` i korenskom `package.json`. |
| PGI | `apps/pogonski-izvestaj/src/main.jsx` pokreće React u `StrictMode` i montira `App` kroz deljeni `AppProviders`. `pages/` povezuje ekrane, `features/` grupiše prikaz i upite po funkciji, a `services/` sadrži HTTP pozive. Vite konfiguracija je u `apps/pogonski-izvestaj/vite.config.js` i `packages/config/src/vite.js`. |
| Osnovne biblioteke | React 19, Vite 6, React Router 7, TanStack React Query 5 i Devtools. UI koristi styled-components, Recharts za grafikone, React Icons i react-hot-toast. Workspace ima i MUI/X Date Pickers, date-fns, react-hook-form, react-select, xlsx i file-saver. Izvori su `package.json`, `packages/ui/src/AppProviders.jsx`, `packages/ui/src/DateTimePicker.jsx`, `packages/ui/src/SearchSelect.jsx` i `apps/pogonski-izvestaj/src/features/dashboard/IspadiPoDanimaChart.jsx`. |

### Rutiranje, navigacija i layout

Portal prikazuje ulaz u PGI kroz `applicationUrl("pogonski")` u `apps/portal/src/pages/Portal.jsx`. PGI koristi `BrowserRouter` sa bazom `/pogonski-izvestaj`. Konfiguracija ruta i tri stavke bočne navigacije potiču iz `apps/pogonski-izvestaj/src/App.jsx`. `packages/ui/src/WorkspaceLayout.jsx` renderuje zaglavlje, ikone sa oznakama, vezu nazad ka portalu i `Outlet`. `packages/ui/src/AppProviders.jsx` obezbeđuje temu, globalne stilove, QueryClient, razvojne alate i obaveštenja.

| Putanja unutar PGI | Stranice i funkcionalnost |
| --- | --- |
| `/` | Mesečni pregled. `apps/pogonski-izvestaj/src/pages/Dashboard.jsx` i `apps/pogonski-izvestaj/src/features/dashboard/DashboardLayout.jsx` povezuju izbor meseca i godine, sažetke, grafikone i linkove do detalja. `apps/pogonski-izvestaj/src/features/dashboard/MMItem.jsx` pokreće PDF za izabrani period i tačku. |
| `/dnevni` | Dnevni pregled. `apps/pogonski-izvestaj/src/pages/DashboardDay.jsx`, `apps/pogonski-izvestaj/src/features/dashboardDay/DashboardDayLayout.jsx` i `apps/pogonski-izvestaj/src/features/dashboardDay/DashboardDayOperation.jsx` povezuju datum, MRC, prikaze i detalje. |
| `/pogonski` | Pogonski pregled. `apps/pogonski-izvestaj/src/pages/DashboardPI.jsx` i `apps/pogonski-izvestaj/src/features/dashboardPI/DashboardPILayout.jsx` povezuju filtere, statistiku i linkove do detalja. |
| `/mesecni/t1…t4` | `apps/pogonski-izvestaj/src/pages/MonthT1.jsx` do `MonthT4.jsx` koriste komponente iz `apps/pogonski-izvestaj/src/features/monthT1/` do `monthT4/`. |
| `/dnevni/t1…t4` | `apps/pogonski-izvestaj/src/pages/DayT1.jsx` do `DayT4.jsx` koriste komponente iz `apps/pogonski-izvestaj/src/features/dayT1/` do `dayT4/`. |
| `/pogonski/t1…t4` | `apps/pogonski-izvestaj/src/pages/PIT1.jsx` do `PIT4.jsx` koriste odgovarajuće `PIT*Table` i dele operacije filtera sa dnevnim stranicama. Primer su `apps/pogonski-izvestaj/src/features/PIT1/PIT1Table.jsx` i `apps/pogonski-izvestaj/src/features/dayT1/DayT1TableOperations.jsx`. |

T1 prikazuje ispade i kvarove, T2 uključenja i isključenja, T3 duže kvarove, a T4 problematiku pogona mreže. Naslovi i izbor tabela su u PGI fajlovima `src/pages/` navedenim iznad. Nepoznata PGI putanja preusmerava na indeks u `apps/pogonski-izvestaj/src/App.jsx`.

### Prijava i pristup

- Portalova stranica `apps/portal/src/pages/Login.jsx` koristi deljenu prijavu. `packages/auth/src/apiAuth.js` poziva `/users/login`, `/users/get_user_by_token` i `/users/logout`. `packages/auth/src/useUser.js` čuva profil pod ključem `["user"]` i smatra korisnika autentifikovanim za zaštićene rute kad `user_role` sadrži `PGI`.
- `packages/ui/src/ProtectedRoute.jsx` prikazuje spinner dok se profil učitava. Pri odbijenom pristupu preusmerava na portalovu prijavu sa `returnUrl`. `packages/auth/src/useLogin.js` po uspehu upisuje profil u keš i proverava destinaciju pre povratka. `packages/auth/src/useLogout.js` uklanja upite iz keša i vraća na prijavu.
- `packages/auth/src/useRole.js` izlaže `hasRole` i indikatore `isBI`, `isPGI`, `isAdmin`. U PGI rutama je primenjen zajednički `ProtectedRoute`. Posebne provere komisije ili privilegije pripreme nisu pronađene u `apps/pogonski-izvestaj/src/App.jsx` i pregledanim PGI ekranima.

### HTTP i TanStack React Query

PGI servisi grade URL od `VITE_BACKEND_URL`. `packages/api-client/src/apiFetch.js` šalje cookie-je sa `credentials: "include"`, pri 401 pokušava `POST /tokens/renew_access` i, ako uspe, ponavlja originalni zahtev jednom. PGI listovni servisi mapiraju `dogadjaji` i `total` na `{ data, count }` i prosleđuju greške hookovima. PDF servis otvara URL u novom tabu. Izvori su `apps/pogonski-izvestaj/src/services/apiMM.js`, `apiDD.js`, `apiPI.js` i `apiReports.js` iz istog direktorijuma.

| Servis u `apps/pogonski-izvestaj/src/services/` | Backend ugovor |
| --- | --- |
| `apiMM.js` | `/mesecni`, `/mesecnip`, `/mesecnit4`, `/mesecnit4p`. Izabrani mesec i godina se prevode u početni i krajnji datum kroz `packages/utils/src/helpers.js`. |
| `apiDD.js` | `/dnevni`, `/dnevnip`, `/dnevnit4p` sa datumom i MRC-om. |
| `apiPI.js` | `/pogonski`, `/pogonskip`, `/pogonskit4` sa datumom i MRC-om. |
| `apiReports.js` | `/reports/pi-mm/pdf` sa `start_date`, `end_date`, `tipd` i `komisija`. Mesečna kartica iz `apps/pogonski-izvestaj/src/features/dashboard/MMItem.jsx` šalje komisiju `0`. |
| `apiLOVs.js` | MRC, organizacije, tipovi i vrste prekida, podvrste, uzroci i poduzroci, objekti, polja i merna mesta. |

- QueryClient ima globalno `staleTime: 0` i jedan ponovni pokušaj. PGI upiti su u hookovima pored prikaza. Mesečni dashboard koristi `["dogadjaji", month, year]` za T1, a T2–T4 koriste `dogadjaji2/3/4` sa mesecom, godinom i stranicom. Izvori su `packages/ui/src/AppProviders.jsx` i `apps/pogonski-izvestaj/src/features/dashboard/useT1ForMonth.js` do `useT4ForMonth.js`.
- Detalji grade ključeve iz URL parametara `month`, `year`, `day`, `mrcId`, `funp` i, za paginirane varijante, `page`. FUP koristi `funp` na frontendu i `fup` u HTTP upitu. Postoje zasebni hookovi za paginirane i nepaginirane varijante. Izvori su `apps/pogonski-izvestaj/src/features/monthT1/useListMonthT1.js`, `apps/pogonski-izvestaj/src/features/monthT1/useListMonthT1_1.js` i `apps/pogonski-izvestaj/src/features/dayT1/useListDayT1.js`.
- Neki različiti upiti imaju isti ključ. Dnevni i pogonski T1 dashboard, na primer, oba koriste `["dogadjaji", day, mrcId]` i pozivaju različite servise. Isto važi za T1–T3 detalje pogonskog pregleda pri istim filterima. Izvori su `apps/pogonski-izvestaj/src/features/dashboardDay/useT1ForDay.js`, `apps/pogonski-izvestaj/src/features/dashboardPI/useT1ForDayPI.js` i `apps/pogonski-izvestaj/src/features/PIT1/useListPIT1.js` do `apps/pogonski-izvestaj/src/features/PIT3/useListPIT3.js`.
- PGI prikazi koriste upite za čitanje. Mutacije za prijavu i odjavu nalaze se u `packages/auth/src/useLogin.js` i `packages/auth/src/useLogout.js`. Primer poslovne mutacije i osvežavanja keša postoji u susednom modulu u `apps/dispecerski-dnevnik/src/features/ddnInterruptionOfDeliveryK/useEditDDNInterruptionOfDeliveryK.jsx`.

### Deljene komponente i šifarnici

| Namena | Izvor i obrazac upotrebe |
| --- | --- |
| Tabele | `packages/ui/src/Table.jsx`, `packages/ui/src/Pagination.jsx`, `packages/ui/src/Spinner.jsx` i `packages/ui/src/Empty.jsx`. Primeri PGI prikaza su `apps/pogonski-izvestaj/src/features/monthT1/MonthT1Table.jsx` i `apps/pogonski-izvestaj/src/features/monthT1/MonthT1Row.jsx`. |
| Forme i izbor | `packages/ui/src/Form.jsx`, `packages/ui/src/FormRow.jsx`, `packages/ui/src/Input.jsx`, `packages/ui/src/Select.jsx`, `packages/ui/src/SearchSelect.jsx` i `packages/ui/src/Modal.jsx`. |
| Filteri | `packages/ui/src/TableOperations.jsx`, `packages/ui/src/Filter.jsx`, `packages/ui/src/MonthSelect.jsx`, `packages/ui/src/YearSelect.jsx` i `packages/ui/src/DaySelect.jsx`. PGI primere daju `apps/pogonski-izvestaj/src/features/dashboard/DashboardOperation.jsx`, `apps/pogonski-izvestaj/src/features/monthT1/MonthT1TableOperations.jsx` i `apps/pogonski-izvestaj/src/features/dashboardDay/DashboardDayOperation.jsx`. |
| Šifarnici | `apps/pogonski-izvestaj/src/features/lovs/MrcSelect.jsx` koristi `useMrcs.js` iz istog direktorijuma. Tu su i birači organizacija, tipova, vrsta, podvrsta, uzroka, poduzroka, objekata, polja i mernih mesta. `useObjTSRP.js` i `useObjHETEVE.js` zavise od MRC-a, `usePoljaGE.js` od objekta, a `usePodUzrokPrek.js` od uzroka. Zavisni hookovi uključuju odgovarajući ID u ključ i koriste `enabled`. |

## Usaglašeno ponašanje pripreme mesečnog izveštaja

Referenca za zajedničku autorizaciju je [AUTHORIZATION_SPECIFICATION.md](../../../go_workspace/ddn_rdc/docs/AUTHORIZATION_SPECIFICATION.md) u backend repozitorijumu. React prikazuje aplikativne role iz korisničkog profila i koristi serverski utvrđena poslovna prava za dostupnost akcija. Backend proverava aktuelni centralni nalog, rolu, poslovni profil, dozvoljena polja i lock pri upisu. Frontend ne predstavlja bezbednosnu granicu. Identitet autora, poslovni profil i komisiju određuje backend. Pre izmene postojećeg profilnog ili drugog API ugovora pregledati njegove potrošače.

- Korisnik sa pravom čitanja radi u read-only režimu dok nema aktivan lock za pripremu. Akciju za preuzimanje prikazati prema serverskim pravima i pokrenuti na izričit zahtev korisnika. Jedan lock pokriva isti mesec i komisiju kroz tabove tačaka.
- Heartbeat ide na 30 sekundi. Lock ističe nakon 5 minuta. Po završetku eksplicitno ga osloboditi. Oslobađanje pri zatvaranju stranice je best effort.
- Drugi browser tab može prikazati stanje, bez tuđeg tokena i bez automatskog preuzimanja aktivnog lock-a. Isti korisnik nema dva aktivna lock-a za isti mesec i komisiju. Različite komisije mogu raditi nezavisno.
- Pri gubitku lock-a ili mreže onemogućiti čuvanje dok se stanje ponovo ne potvrdi. Sačuvati lokalne neupisane izmene i originalne vrednosti. Pri HTTP 409 razlikovati zauzet ili izgubljen lock, višeznačan profil, konflikt originalnih vrednosti i istek čekanja na fizički red prema potvrđenom API ugovoru. Ponuditi osvežavanje i ponovno preuzimanje kada je dozvoljeno. Refetch ne prepisuje lokalni draft.
- Tačan obuhvat pregleda, prikaza drugih komisija i istorije ostaje otvoren.

## Predlog React integracije

1. Dodati namenski ekran pod postojećim `ProtectedRoute` i `WorkspaceLayout` iz `apps/pogonski-izvestaj/src/App.jsx`. Kandidat za putanju je `/mesecni/priprema` unutar PGI aplikacije. Vidljivost stavke u navigaciji uskladiti sa serverskim pristupom.
2. Koristiti `apps/pogonski-izvestaj/src/pages/Dashboard.jsx` i `apps/pogonski-izvestaj/src/features/dashboard/DashboardOperation.jsx` kao referencu za izbor perioda. Povezati namenski direktorijum u `features/` i servis u `services/` uz deljene komponente, šifarnike i `apiFetch`.
3. Za nove upite uključiti identitet operacije u ključ, uz period, komisiju, MRC, filtre i stranicu gde utiču na odgovor. Mutacije povezati sa `useMutation` i osvežiti relevantne upite posle uspešnog čuvanja. Postojeći read-only izveštaji i PDF zadržavaju svoje ugovore.

## Regresija faze 91.1 od 03.12.2026.

U lokalnim React aplikacijama sa Go backendom i Oracle testnom bazom prošli su portal, profil i avatar, PGI pristup, mesečni i dnevni pregled i PDF, DDN pregled, filteri i Excel, BI kontrole unutar DDN-a, pristup Šemama i Radu zaštite, više tabova uz REG-02 i lokalna odjava. PGI pogonski pregled je dao HTTP 500 (REG-01). Filter komisije na postojećem mesečnom ekranu je neprimenljiv, a DDN poslovni upisi nisu izvršeni.

BI se koristi kao rola u DDN-u. Njena buduća upotreba pripada posebnoj DDN analizi. Šeme i Rad zaštite nemaju sopstvena pravila po aplikativnim rolama. Obe funkcionalnosti prolaze kroz zajednički ProtectedRoute, koji trenutno implicitno zahteva PGI preko useUser. Test sa korisnikom koji ima PGI ne pokazuje ponašanje naloga bez PGI. Sačuvati postojeće ponašanje dok se ne potvrdi očekivana politika.

REG-02 nastajao je kada je React Router sa basename-om `/sheme` generisao korensku putanju bez završne kose crte, koju Vite sa base `/sheme/` pri F5 odbija pre učitavanja aplikacije. Šeme sada koriste `import.meta.env.BASE_URL`. Njihov Vite dodatak preusmerava tačan `/sheme`, `/sheme/sheme` i `/sheme/sheme/` na `/sheme/` sa HTTP 308 i zadržava ceo izvorni query string. Fallback React Router-a zadržava query i fragment. Lokalni dev i produkcijski build pokrenut kroz Vite preview provereni su u Chromium-u sa sintetičkim API odgovorima. Stvarni reverse proxy mora zasebno potvrditi isto preusmerenje i SPA fallback za `/sheme/`. [Detaljna analiza](../../../go_workspace/ddn_rdc/docs/PHASE_91_1_REGRESSION_ANALYSIS.md) · [Lokalni rezultati i produkcijska provera](MONTHLY_PREPARATION_FRONTEND_TEST_GUIDE.md#reg-02--šeme)

## Usaglašeni ciljni pristup aplikacijama

Šeme su zajednička funkcionalnost svih aplikacija i ciljno ne uslovljavaju pristup PGI rolom. Rad zaštite za sada koriste korisnici sa PGI rolom. Trenutno obe aplikacije koriste deljeni guard sa implicitnom PGI proverom.

Za poslovni pristup PGI i DDN cilj je odgovarajući profil u PGI_KOR odnosno DDN_KOR preko aktivnog TIS mapiranja. Čitanje i upis imaju zasebne uslove, a poslovni profil određuje i obuhvat. O dodatnom uslovu centralne role za opšti pristup odlučuje se posebno. Više poslovnih profila može omogućiti pristup. Jednoznačnost zavisi od operacije. BI je rola u DDN-u. 91.2.B ne menja frontend guard-ove.
