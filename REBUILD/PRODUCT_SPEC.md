# Fotbal Plus — specificație pentru reconstrucție de la zero

## Principii
- Aplicație Android în limba română, fără branding de asistent AI.
- Implementare nouă, modulară; codul vechi nu este baza implementării.
- Date, cote și rezultate numai din furnizori reali; lipsa datelor se afișează explicit, niciodată completată cu valori inventate.
- Predicțiile se salvează înainte de start și toate sunt decontate după meci, inclusiv pierderile.

## Furnizori și configurare
- API-Football
- TheRundown API V2
- Football-Data.org
- Telegram Bot Token și Chat ID
- Setări persistente local, cu migrare versionată și păstrare la upgrade. Secretele nu se includ în repository sau APK; utilizatorul le introduce în aplicație. La upgrade peste aceeași instalare se păstrează; dezinstalarea Android poate șterge datele aplicației.

## Module funcționale
1. Tablou de bord: meciuri, ligi, formă, clasamente și actualizarea datelor.
2. Fișă meci: formă generală/acasa/deplasare, H2H, goluri, cornere, cartonașe, absențe și arbitru când sursa oferă date.
3. Piețe: 1X2, șansă dublă, goluri peste/sub, ambele marchează, cornere și cartonașe numai când există cote/date reale.
4. Probabilități: modele statistice calibrate, probabilitate estimată, cotă reală, probabilitate implicită a cotei și diferență/edge.
5. Generator: patru bilete robot, țintă cote totale 50–150 și 10–30 selecții (preferință 10–12 minimum), fără a forța selecții când datele nu susțin selecția; afișează motivul dacă nu există suficiente oportunități.
6. Istoric bilete și buton manual VERIFICĂ BILETE, cu stări câștigat/pierdut/în așteptare și decontare verificabilă.
7. Telegram: test de trimitere și transmiterea biletelor generate.
8. Setări API: stare distinctă pentru conectare, autorizare, date valide și zero rezultate.

## Motor de învățare și evaluare
- Arhitectură de modele multiple: Poisson/Dixon-Coles pentru goluri, Elo/forma echipelor, modele specifice piețelor și model de calibrare.
- Backtesting cronologic fără scurgere de informații din viitor; validare separată pe ligi, piețe și intervale.
- Predicțiile sunt imuabile după publicare; fiecare păstrează timestamp, versiunea modelului, probabilitatea și cota observată.
- După rezultat: calculează hit rate, ROI, yield, Brier score, log loss, calibrare și eșantion; raportează toate selecțiile, inclusiv pierderile.
- Învățare incrementală doar după validare; păstrează versiuni și poate reveni la modelul anterior dacă performanța se degradează.
- Actualizare programată a datelor și evaluare continuă; nu modifică retroactiv predicții și nu promite 90% reușită. 90% este țintă experimentală, nu garanție.

## Fiabilitate Android
- applicationId stabil și identitate de semnare stabilă; versionCode crescător.
- Verificare certificat APK înainte de distribuire; buildul nu este considerat livrabil până când instalarea peste versiunea anterioară este verificată.
- Iconiță originală fotbal 3D integrată în toate densitățile/resursele launcher.
- Persistență locală versionată, backup/migrare controlată și teste de upgrade.
- CI: build, teste, verificare semnătură, verificare applicationId, APK artifact.

## Criterii de acceptare
- Fiecare furnizor este testat separat; erorile 401, rate limit, timeout și zero rezultate sunt diferențiate.
- Nu se publică un pariu fără cotă reală, sursă și timestamp.
- Rata de reușită și profitabilitatea se calculează numai din predicții înregistrate anterior rezultatului.
- Nu se lansează build fără modificare reală și teste relevante.
