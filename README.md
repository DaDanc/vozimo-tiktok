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

## Ručni koraci (popunjava se u Fazi 3)

- TikTok račun **vozimo.eu** – napravljen i povezan s Bufferom ✔
- Buffer pristup i GitHub secrets – upute u Fazi 3.
