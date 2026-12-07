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

## Ručni koraci (popunjava se u Fazi 3)

- TikTok račun **vozimo.eu** – napravljen i povezan s Bufferom ✔
- Buffer pristup i GitHub secrets – upute u Fazi 3.
