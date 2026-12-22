# vozimo-tiktok

Automatski generirani TikTok videi s animiranim prometnim situacijama za kandidate za vozačku (Hrvatska).
Faceless. vozimo.eu ide samo u bio. Sve se vrti na GitHub Actionsu.

Rad po fazama: **Faza 1 (gotova)** – pravila i scenariji · Faza 2 – animacija (Remotion + edge-tts) · Faza 3 – automatska objava (Buffer).

## Faza 1 – pravila i scenariji

| Što | Gdje |
|-----|------|
| Rule engine (redoslijed prolaska) | `src/engine/engine.ts` |
| Citati zakona/pravilnika za svako pravilo | `src/engine/law.ts` |
| Preuzeti tekstovi propisa | `docs/law/` |
| **Popis pravila za provjeru** | [`docs/PROVJERA.md`](docs/PROVJERA.md) |
| Ručno izvedene osnovne situacije s točnim odgovorom | `src/scenarios/bases.ts` |
| 120 validiranih scenarija | `data/scenarios.json` |
| Odbijeni scenariji s razlogom | `data/rejected.json` |
| Pregled sa skicama, OK / Izbaci | `review/review.html` |
| Odobreni scenariji (samo oni se objavljuju) | `data/approved.json` |

### Kako nastaje scenarij

1. U `bases.ts` je ~45 osnovnih situacija; točan odgovor (`expect`) za svaku je **ručno izveden**.
2. Generator iz svake radi varijante (rotacija raskrižja za 0/90/180/270°, boje, tip vozila).
3. Validator za svaku varijantu pokreće rule engine. Ako se odgovor engina **ne poklapa** s ručnim,
   ili engine kaže da situacija nije podržana / nema rješenja, varijanta ide u `rejected.json` s razlogom.
4. Od valjanih se bira 120, poredanih od lakših (težina 1) prema težima (5).

Scenarij (JSON): `intersection` (tip: `cross` / `T` / `Y` / `roundabout`; krakovi sa znakom B01/B02/C06,
semaforom, pješačkim prijelazom, tračnicama, biciklističkom trakom; dopunska ploča `mainRoad`),
`vehicles` (tip, boja, krak, smjer, žmigavac, rotirka), `pedestrians`, `question`, 3 `options`,
`correctIndex`, `answer`, `explanation`, `articles`, `citations`. Tipovi: `src/engine/types.ts`, `src/scenarios/schema.ts`.

### Pregled (review.html)

Otvori `review/review.html` u pregledniku (na računalu ili mobitelu). Za svaki scenarij klikni **OK** ili **Izbaci**
(pamti se u pregledniku). Zatim **Preuzmi approved.json** (ili **Kopiraj JSON**) i spremi ga kao
`data/approved.json` u repozitoriju (na GitHubu: *Add file → Upload files* ili uredi datoteku i zalijepi).
Gumb **Učitaj approved.json** vraća ranije odluke.

### Naredbe

```
npm ci
npm test            # testovi enginea + provjera data/scenarios.json
npm run generate    # ponovno generira data/ i review/
npm run check       # typecheck + testovi + generate + provjera da je sve commitano (isto kao CI)
```

## Faza 2 – animirani videi

- **Remotion** (React + TypeScript), 1080×1920, 30 fps, 15–25 s. Kod: `src/video/` (prikaz) i `src/videoplan/` (putanje, raspored, vremenska crta).
- Tijek videa: hook (2 s) → vozila dolaze i staju, žmigavci, oznaka boje → pitanje i A/B/C → **5 s odbrojavanja** s tikanjem (vrijeme za odgovor) → točan odgovor zeleni → vozila stvarno prolaze tim redom (redni broj iznad svakog) → objašnjenje + članak → „Jesi pogodio? Piši u komentar 👇“.
- Svaki 4. video (Faza 3): format **„Što znači ovaj znak?“** – pitanja `z01…z17` u `data/signs.json`; naziv i značenje doslovno iz Pravilnika NN 92/19. I njih treba odobriti u `review.html`.
- **Glas:** edge-tts `hr-HR-GabrijelaNeural` (ili `hr-HR-SreckoNeural`), titlovi riječ po riječ. Ako bi video bio dulji od 25 s, izgovara se kraća verzija (bez zagrada → kratki odgovor „Točno je B.“ → samo prva rečenica objašnjenja → brži govor); **na ekranu uvijek ostaje puno objašnjenje i članak**. Ako ni tada ne stane, video se ne renderira.
- **Zvukovi** (`public/sfx/`): generirani skriptom `scripts/gen-sfx.ts`, CC0.
- **Znakovi** (`public/signs/`): samo **public domain** SVG-ovi s Wikimedia Commonsa, licenca svakog u `public/signs/licenses.json`. Preuzima ih workflow *Preuzmi znakove* (Wikimedia lokalno vraća 429). Znakovi čiji SVG na Commonsu **nije** public domain (npr. B02, C06 – CC BY-SA) nisu preuzeti; B01, B02, C06 i dopunska ploča E14 crtaju se u kodu prema Pravilniku. Napomena: crteži na Commonsu mogu biti starije izvedbe – pri pregledu usporedi s prilozima Pravilnika NN 92/19.
- Testovi (`tests/video.test.ts`) za svih 120 scenarija provjeravaju da se vozila nigdje ne preklapaju, da ne udaraju pješake, da svi koji prolaze izađu iz kadra i da video traje ≤ 25 s.
- **Remotion licenca:** besplatna za pojedince i tvrtke do 3 zaposlena; za veće tvrtke treba licenca (remotion.dev/license).

### Naredbe (Faza 2)

```
npx tsx scripts/render.ts --no-tts --props-only s005   # samo props (procjena trajanja), bez glasa
npx tsx scripts/stills.ts s005 3 10 15                  # PNG kadrovi za brzi pregled
npx tsx scripts/render.ts s005 s060 s114 z01            # glas + MP4 u out/ (treba Python s edge-tts i mutagen)
```

Na GitHubu: **Actions → Testni render → Run workflow** (upiši ID-jeve) → video je u *Artifacts*.

## Faza 3 – automatsko objavljivanje (Buffer + GitHub Actions)

Isti način kao clipper projekt: video se uploada na **Cloudinary** (javni link), pa se zakaže u **Bufferu** preko API-ja, a Buffer ga objavi na TikTok. Sve radi na GitHub Actionsu, bez tvog računala.

- **4 videa dnevno od 18. 12. 2026.** (Europe/Zagreb, ±10 min): **12:30 Tko je kriv · 15:30 Žuti Audi · 18:30 Bijeli BMW · 21:30 Tko je kriv** (`config.json` → `raspored`, `raspored_od`). Kvizovi (raskrižja, znakovi) se više ne objavljuju (`termini: []`), kod i podaci ostaju.
- **Dan u autoškoli** (crtana priča o Vozimu, `d001`…): **svaki 4. dan u 17:00** uz redovne objave (`raspored` → `svakih_dana`, `od`). Epizode, tekst i redoslijed: `src/dan/build.ts` (`EPIZODE`, `DAN_REDOSLIJED`), scene: `src/video/Dan.tsx` i `DanEpizode.tsx`, opisi: `config.json` → `opisi_dan`. Glas: Srećko (`DAN_VOICE`). Bez zalihe se termin preskače; upozorenje stiže kad ostanu dvije epizode. Glazba: `scripts/dan-zvuk.py`.
- **Tko je kriv** ide točno redom iz `KRIV_REDOSLIJED` (`src/kriv/build.ts`): 50 videa, od toga 16 „BMW uvijek ima prednost“ fora (8 u prvih 25, 8 u drugih 25, nikad dvije zaredom).
- **Zaliha:** kad nekom formatu ostane sadržaja za manje od 5 dana (`upozori_dana_zalihe`), stigne ⚠️ obavijest. Kad Tko je kriv ostane prazan, termin popuni Audi ili BMW (onaj kojeg ima više).
- **Prati videi:** broj grešaka se namjerno nigdje ne otkriva (ni video, ni opis, ni komentar); `out/<id>/odgovor.txt` je samo za nas. Na videu piše broj epizode lika („Žuti Audi #7“, iz `used.json` bez otkazanih).
- Workflow **Objavi na TikTok** rano ujutro (≈ 04:17 po zimskom vremenu) napravi sva 4 današnja videa i zakaže ih u Bufferu. Rezervni runovi kasnije ujutro uhvate propušteno (GitHub cron zna kasniti); termin koji je prošao prije više od 60 min se preskače.
- Objavljuje se **samo na TikTok kanal `vozimo.eu`** (`config.json` → `kanal`). Ako u Bufferu nema točno jednog takvog kanala, ništa se ne objavljuje (nikad „na sve kanale“).
- **Red:** samo odobreni iz `data/approved.json`, redom od lakših prema težima; **svaki 4. video je znak** (ako ima odobrenih z…); **ista tema nikad dvaput zaredom**; bez ponavljanja – sve objavljeno se zapisuje u `used.json`.
- **Opis:** jedno pitanje + hashtagovi. Zasebni popisi u `config.json`: `opisi_audi`, `opisi_bmw`, `opisi_kriv`, `opisi_kriv_fora` (po 22); isti opis se ne ponavlja u zadnjih 15 objava istog formata (`bez_ponavljanja_opisa`). Nema linka – vozimo.eu je samo u biu.
- **Ništa napola:** video mora proći render, provjeru (1080×1920, ima zvuk, 15–25 s, veličina) i upload prije zakazivanja. Scenarij koji ne uspije se preskače (`used.json` → `preskoceno`) i javlja.
- **Obavijesti** stižu kao komentar u pinani Issue **📋 Objave vozimo.eu** (GitHub ti šalje mail/obavijest jer te spominje):
  - ❌ svaka greška workflowa (s razlogom i linkom na log),
  - ❌ objava koju Buffer/TikTok nije objavio,
  - ⚠️ kad ostane ≤ 20 neobjavljenih (pa ≤ 10, ≤ 4, 0).
- Lokalno: `npx tsx scripts/publish.ts plan --od 2026-12-18 --do 2027-01-09` ispiše simulaciju (datum, termin, ID, format) i javi prazne termine i ponavljanja.

## Ručni koraci

1. **TikTok račun vozimo.eu** – napravljen i povezan s Bufferom ✔ (vozimo.eu u bio).
2. **Buffer API ključ** – isti kao za clipper može: Buffer → Settings → API → (postojeći ili *Create key*). U GitHubu repoa **vozimo-tiktok**: *Settings → Secrets and variables → Actions → New repository secret* → ime `BUFFER_API_KEY`.
3. **Cloudinary** – isti račun kao za clipper: Cloudinary Dashboard → *API Environment variable* (`cloudinary://…`) → secret `CLOUDINARY_URL`.
4. **Provjera:** *Actions → Provjeri postavke → Run workflow* – mora pisati `✅ objavljuje se na: tiktok vozimo.eu` i `✅ SVE SPREMNO`.
5. **Odobri pitanja o znakovima** (z01–z17) u `review.html` i spremi `data/approved.json` – bez toga se format znakova ne objavljuje.
6. **Uključi automatsko objavljivanje:** *Settings → Secrets and variables → Actions → Variables → New repository variable* → `OBJAVLJIVANJE` = `da`. (Isključuje se brisanjem varijable.) Prvi dan možeš pokrenuti i ručno: *Actions → Objavi na TikTok → Run workflow*.
