# PGI mesečna priprema — predaja projekta

Stanje 23.12.2026.

## Polazište za nastavak

- Frontend `tis_frontend` i backend `ddn_rdc` koriste granu `main`. Poslednje verzije praktično testirane na poslovnom računaru su frontend `9513817` i backend `786ac7c`.
- Poslovni workspace je `D:\react_workspace\tis_frontend` i `D:\go_workspace\ddn_rdc`. Kućni workspace je pod `E:\Tijana`.
- Posle praktične verifikacije pripremljene su lokalne PGI vizuelne i dokumentacione izmene. Za commit i push potrebno je odobrenje. Pre nastavka pregledati `git status -sb` u oba repozitorijuma. Lokalno korisničko uputstvo sačuvati van commita.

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

## Poslednje poslovne provere

Go test/build/vet i Git diff check PASS, Node 80/80, Chromium i interceptor 59/59, pet produkcijskih buildova PASS. Potvrđeni su auth oporavak sa draftom, istek i ponovno sticanje lease-a, Forms konflikt, promena korisnika, A–D za nepoznati SAVE/RELEASE i odjava uz čuvanje. Portal, DDN i Rad zaštite provereni su u prijavljenom obimu. Matrica B01–B40 opisuje zasebne automatizovane dokaze, uključujući ABA i proveru accessibility stabla.

Posle lokalnih vizuelnih izmena ponovo su prošli Node 80/80, Chromium i interceptor 59/59 i produkcijski buildovi 5/5. UI-16 automatizacija potvrđuje stabilne koordinate i prvi klik tokom ponovne provere lease-a. Praktičan pregled novog izgleda je planiran u vodiču.

Zadržani Oracle testni fixture je **jul 2099, RUN_ID `20261221122515`**. Stavka `1113002` ima četiri nova istorijska zapisa 302–305. Završni inventar ima 11 istorijskih slogova, poslednji ID 305 i 0 lock slogova. Pre sledeće upotrebe proveriti početni inventar. Čišćenje zahteva zasebno odobrenje.

## Otvorene stavke i redosled

1. Pregledati lokalne vizuelne izmene, odobriti commit/push i sprovesti kratku praktičnu regresiju u obe teme, sa prvim klikom UI-16, tastaturom i čitačem ekrana.
2. Sačuvati evidenciju stvarnog CORS preflight-a i odbijanja neusaglašenog identiteta na usklađenom paru verzija. U produkciji uvesti sve backend instance sa novim ugovorom pre frontenda dok je PGI saobraćaj pauziran.
3. REG-02 za Šeme je implementiran i lokalno potvrđen u dev i build preview režimu. Šeme koriste basename iz Vite BASE_URL. Lokalni Vite normalizuje ulazne putanje i duplirani koren uz očuvanje query stringa. Pre produkcijskog puštanja proveriti kanonizaciju i SPA fallback na stvarnom reverse proxy-ju. Commit i push čekaju odobrenje.
4. R01–R07 i PRE-01–PRE-03 ostaju otvoreni. Potrebne su provere zakasnelog refresh/logout odgovora, ciljanog HTTPS/proxy okruženja i ponovne transportne isporuke, preostala praktična regresija drugih aplikacija i brzo Back/Forward ponašanje. Zadržati A29.4 i A36.
5. E.3.4, E.3.5 i 91.7 ostaju formalno otvorene. Kasnije raditi 91.8 (prikaz istorije) i 91.9 po odobrenom redosledu.

## Dokumentacija

- [Vodič, matrica i praktična regresija](MONTHLY_PREPARATION_FRONTEND_TEST_GUIDE.md)
- [Plan editovanja i pretprodukcijske odluke](MONTHLY_PREPARATION_EDITING_PLAN.md)
- [Frontend kontekst i pokretanje aplikacija](FRONTEND_CONTEXT.md)
- [Backend napredak i rezultati](../../../go_workspace/ddn_rdc/docs/MONTHLY_REPORT_PROGRESS.md)
- [Backend specifikacija mesečne pripreme](../../../go_workspace/ddn_rdc/docs/MONTHLY_REPORT_SPECIFICATION.md)
- [Specifikacija autorizacije i vezivanja identiteta](../../../go_workspace/ddn_rdc/docs/AUTHORIZATION_SPECIFICATION.md)
- [Runbook za Oracle testne fixture-e](../../../go_workspace/ddn_rdc/docs/oracle/monthly-preparation-save/README.md)
