# Popis za provjeru (pravila)

Izvori: ZSPC, pročišćeni tekst NN 67/08 … 145/24 sa zakon.hr (`docs/law/zspc-zakon.hr.txt`) i
Pravilnik o prometnim znakovima, signalizaciji i opremi na cestama NN 92/19 (`docs/law/pravilnik-nn92-19.txt`).
Oba preuzeta 7. 12. 2026.

## A) NIJE implementirano – nisam 100 % siguran ili nemam izvor

| # | Pravilo | Zašto nije implementirano | Što trebam od tebe |
|---|---------|---------------------------|--------------------|
| A1 | **Policajac koji upravlja prometom** | ZSPC čl. 33. st. 3. upućuje na *Pravilnik o načinu postupanja policijskih službenika u obavljanju poslova nadzora i upravljanja prometom na cestama*; značenja položaja ruku/tijela nisu u ZSPC-u, a taj pravilnik nisam pribavio. Zna se samo poredak (čl. 34. st. 3.): ovlaštena osoba ispred svjetala, znakova i pravila. | Link ili NN broj važećeg pravilnika (ili potvrda da je tekst iz udžbenika autoškole ispravan). |
| A2 | **„Nitko nema prednost – sporazumijevanje“** | Riječ „sporazum“ ne postoji u ZSPC-u; zakon ne propisuje rješenje kad se propuštanje zatvori u krug (npr. 4 vozila ravno). Engine to prepoznaje kao `deadlock`. 3 takve situacije (12 varijanti) su u `rejected.json`. | Ako želiš takva pitanja, izvor koji kaže koji je odgovor točan (npr. službeno ispitno pitanje HAK-a/MUP-a). |
| A3 | **Kružni tok bez znakova** | ZSPC nema posebno pravilo za kružni tok (spominje ga samo čl. 73. st. 1. – pretjecanje). Implementirano je samo kad je na svakom ulazu B01 (tada: ulazno vozilo propušta vozila u toku). | Ništa, osim ako želiš i kružne tokove bez znaka. |
| A4 | **Kružni tok: vozilo u toku izlazi prije tvog ulaza** | Ne generiramo (ovisi o žmigavcu i procjeni – nejasno za ispitno pitanje). | – |
| A5 | **Interventno vozilo na semaforu** | Čl. 149. st. 1. izuzima ih od čl. 57. (prednost), ali **ne** navodi čl. 59. (svjetla); čl. 152. traži da ih drugi propuste. Odnos nije jednoznačan. | Potvrda tumačenja. |
| A6 | **Tramvaj + pješaci, tramvaj + interventno vozilo, dva tramvaja, tramvaj na semaforu** | Čl. 111. primjenjuje čl. 34.–110. na tramvaj „na odgovarajući način“; čl. 133./134. (pješaci) i 149./152. su izvan tog raspona. | Potvrda tumačenja ako želiš te kombinacije. |
| A7 | **Semafor ne radi (ugašen)** | Zakon to izričito ne uređuje. | – |
| A8 | **Bicikl na biciklističkoj traci + vozilo s poprečnog kraka** | Čl. 57. st. 6. uređuje samo vozilo koje *skreće* preko trake uzduž svog kolnika; prijelaz bicikla preko poprečnog kolnika (čl. 112. st. 6.–7.) ovisi o oznakama. | – |
| A9 | **Pješaci uz žuto trepćuće svjetlo** | Nije jasno vrijedi li čl. 133. ili 134. | – |
| A10 | **Izmjene propisa nakon NN 145/24** | zakon.hr prikazuje pročišćeni tekst zaključno s NN 145/24 (baza ažurirana do NN 136/26). Pravilnik je korišten u izvornom tekstu NN 92/19. | Provjera postoje li izmjene ZSPC-a 2025.–2026. ili izmjene Pravilnika NN 92/19 koje diraju čl. 57.–63., 133.–134., 149.–152. odnosno znakove B01, B02, C06, E14. |

Jasna pravila koja još nisu implementirana (nisu sporna, samo nisu u Fazi 1): zelena strelica (čl. 60.),
vozilo koje je već ušlo u raskrižje (čl. 61.), ulazak s makadama (čl. 57. st. 5.).

## B) Implementirano, ali IZVEDENO (zakon to ne kaže doslovno) – molim potvrdu

| # | Pravilo u engineu | Pravna osnova |
|---|-------------------|---------------|
| B1 | Vozila čije se putanje ne sijeku prolaze **istodobno** (npr. ti ideš ravno, vozilo slijeva skreće desno; dva lijeva skretanja iz suprotnih smjerova). | Definicija propuštanja, čl. 2. t. 78.; za dva lijeva skretanja izričito čl. 63. st. 3. |
| B2 | **Glavna cesta skreće (E14-1):** vozila na glavnoj cesti imaju prednost pred sporednima; *međusobno* (i sporedna međusobno) primjenjuju čl. 57. st. 1. i 2. | B01/B02/C06 + E14-1 (Pravilnik) i čl. 57. st. 1.–2. („ceste iste važnosti“). Pravilnik za E14-1 kaže samo „označavaju položaj ceste s pravom prednosti“. |
| B3 | Vozilo sa sporedne ceste propušta **sva** vozila na glavnoj, i ona koja s glavne skreću u sporednu. | B01: „dati prednost svim vozilima koja se kreću cestom na koju on nailazi“. |
| B4 | **Žuto trepćuće = vrijede znakovi.** | Čl. 59. st. 3. kaže samo „povećani oprez“; obveza poštivanja znakova iz čl. 34. st. 1. |
| B5 | **Tramvaj na sporednoj cesti (B01)** propušta glavnu cestu, ali prema običnom vozilu s druge sporedne ceste ima prednost. | Čl. 57. st. 3. („osim ako postavljenim prometnim znakom nije drukčije određeno“) – znak uređuje samo odnos prema glavnoj cesti. U trenutnih 120 scenarija ovaj odnos se ne pojavljuje. |
| B6 | **Interventno vozilo** ima prednost kad ima svjetlosne **ili** zvučne znakove; u scenarijima uvijek ima oba. | Čl. 149. st. 1. + čl. 152. st. 1. |
| B7 | Na semaforiziranom raskrižju pješaci su samo na prijelazu kraka koji ima **crveno** (tj. hodaju usporedno sa zelenim tokom); vozilo koje skreće prema njima propušta ih. | Čl. 133. st. 2. |
| B8 | Bicikl na kolniku je vozilo kao i ostala. | Čl. 2. t. 49. |

## C) Video (Faza 2) – molim pogledaj

| # | Što | Napomena |
|---|-----|----------|
| C1 | Prikaz **oznaka na kolniku** (isprekidana/puna razdjelna, zaustavna crta: isprekidana uz B01, puna uz B02, pješački prijelaz, biciklistička traka). | Pojednostavljen tlocrt; točne dimenzije iz Pravilnika nisu modelirane. |
| C2 | **Znakovi B01, B02, C06 i ploča E14** nacrtani su u kodu (SVG s Commonsa za B02/C06 je CC BY-SA, ne public domain). | Provjeri izgled u testnim videima. |
| C3 | Kad video ne stane u 25 s, **govor** je skraćen (bez zagrada / samo prva rečenica); tekst na ekranu je uvijek pun. | Vidi README, Faza 2. |
