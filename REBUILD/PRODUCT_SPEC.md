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


## Cerință UI detaliată — fișa fiecărui meci (confirmată 24.12.2026)
- La atingerea unui meci din listă se deschide fișa completă a acelui meci. Deschiderea fișei NU adaugă automat selecții pe bilet și NU pornește generatorul. Utilizatorul inspectează piețele și decide manual.
- Interfață nouă, proiectată integral pentru mobil: navigare clară, card meci, taburi/sectoare pentru Prezentare, Piețe, Statistici, Echipe și Istoric; design original inspirat funcțional de cele mai bune aplicații de analiză fotbalistică, fără copierea identității lor.
- Pentru fiecare piață și fiecare selecție se afișează separat: cota disponibilă efectiv, casa/furnizorul cotei, ora ultimei actualizări, probabilitatea modelului, probabilitatea implicită a cotei (cu marja eliminată când există suficiente cote comparabile) și diferența dintre probabilități. Dacă un câmp nu este disponibil, se afișează „Indisponibil”, nu o valoare inventată.
- Exemplu de rând: „1 — Dinamo câștigă | Cotă 2,50 | Probabilitate estimată 40,0% | Actualizat 14:32”. Exemplul este doar format de afișare, nu predicție sau cotă reală pentru un meci concret.
- Primele 20 de piețe, în ordinea priorității:
  1. Rezultat final 1
  2. Egal X
  3. Rezultat final 2
  4. Șansă dublă 1X
  5. Șansă dublă 12
  6. Șansă dublă X2
  7. Pauză — 1X2
  8. Pauză/Final (HT/FT)
  9. Peste/Sub 0,5 goluri
  10. Peste/Sub 1,5 goluri
  11. Peste/Sub 2,5 goluri
  12. Peste/Sub 3,5 goluri
  13. Total goluri interval 1–3
  14. Total goluri interval 1–4
  15. Total goluri interval 1–5
  16. Total goluri interval 2–3
  17. Total goluri interval 2–4
  18. Total goluri interval 2–6
  19. Ambele echipe marchează — Da/Nu (GG/NG)
  20. Fiecare echipă marchează / echipă marchează cel puțin un gol (unde piața este oferită).
- În plus, se afișează toate piețele uzuale suplimentare pe care furnizorii le livrează efectiv: goluri pe reprize, goluri echipă, rezultat corect, handicap asiatic/european, cornere, cartonașe, șuturi și șuturi pe poartă. Categoriile fără date/cote reale nu sunt simulate.
- „Winner 1 / Winner 2” este mapat la victoria gazdelor/oaspeților și nu se dublează ca piață diferită de 1/2 decât dacă furnizorul definește explicit altă piață.
- Intervalele de goluri sunt mutual exclusive și exhaustive doar în limitele indicate; definițiile pieței (inclusiv dacă intervalele sunt inclusive) se păstrează conform furnizorului.
- Probabilitățile sunt estimate independent pentru fiecare selecție și calibrate pe piață; nu se afișează un procent generic copiat de la 1X2 pentru alte piețe.
- La încărcare, utilizatorul vede întâi piețele principale și poate extinde toate celelalte categorii. Actualizarea cotelor nu trebuie să blocheze navigarea.
