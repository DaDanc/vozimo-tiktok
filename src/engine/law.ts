/**
 * Pravni izvori za svako pravilo koje engine primjenjuje.
 *
 * Citati su doslovno preuzeti iz:
 *  - Zakon o sigurnosti prometa na cestama (ZSPC), NN 67/08, 48/10, 74/11, 80/13, 158/13, 92/14,
 *    64/15, 108/17, 70/19, 42/20, 85/22, 114/22, 133/23, 145/24 — pročišćeni tekst sa zakon.hr
 *    (kopija: docs/law/zspc-zakon.hr.txt, preuzeto 2026-12-07)
 *  - Pravilnik o prometnim znakovima, signalizaciji i opremi na cestama, NN 92/19
 *    (kopija: docs/law/pravilnik-nn92-19.txt, preuzeto s narodne-novine.nn.hr 2026-12-07)
 *
 * Službeni tekstovi propisa nisu predmet autorskog prava (Zakon o autorskom pravu, čl. 8.).
 */

export type RuleId =
  | 'RIGHT_HAND' // ZSPC 57/1
  | 'LEFT_TURN' // ZSPC 57/2
  | 'TRAM' // ZSPC 57/3
  | 'PRIORITY_ROAD' // ZSPC 57/4 + Pravilnik C06
  | 'SIGN_B01' // Pravilnik B01
  | 'SIGN_B02' // Pravilnik B02
  | 'MAIN_ROAD_PLATE' // Pravilnik E14 / E14-1
  | 'BIKE_LANE' // ZSPC 57/6
  | 'LEFT_LEFT_PASS' // ZSPC 63/3
  | 'LIGHT_RED' // ZSPC 59/1 t.1
  | 'LIGHT_GREEN' // ZSPC 59/1 t.2
  | 'LIGHT_FLASHING_YELLOW' // ZSPC 59/3
  | 'OBEY_SIGNS' // ZSPC 34/1, 34/2
  | 'EMERGENCY' // ZSPC 149/1 + 152/1
  | 'EMERGENCY_MUTUAL' // ZSPC 149/4
  | 'PED_UNCONTROLLED' // ZSPC 134/1
  | 'PED_TURNING_CONTROLLED' // ZSPC 133/2
  | 'ROUNDABOUT_B01' // Pravilnik B01 na ulazima u kružni tok
  | 'NO_CONFLICT'; // ZSPC 2/1 t.78 – propuštanje ima smisla samo kad se putanje sijeku (izvedeno)

export interface Citation {
  /** Kratka oznaka za video / objašnjenje. */
  short: string;
  /** Puni izvor. */
  source: string;
  /** Doslovni citat (ili relevantni dio). */
  quote: string;
}

const ZSPC = 'Zakon o sigurnosti prometa na cestama (NN 67/08 … 145/24)';
const PRAV = 'Pravilnik o prometnim znakovima, signalizaciji i opremi na cestama (NN 92/19)';

export const LAW: Record<RuleId, Citation> = {
  RIGHT_HAND: {
    short: 'ZSPC čl. 57. st. 1.',
    source: `${ZSPC}, članak 57. stavak 1.`,
    quote:
      'Na raskrižju cesta iste važnosti ili u susretu s drugim vozilom vozač je dužan propustiti vozilo koje nailazi s njegove desne strane.',
  },
  LEFT_TURN: {
    short: 'ZSPC čl. 57. st. 2.',
    source: `${ZSPC}, članak 57. stavak 2.`,
    quote:
      'Vozač vozila koje skreće ulijevo dužan je propustiti vozilo koje, dolazeći iz suprotnog smjera, zadržava smjer svojeg kretanja ili skreće udesno, osim ako postavljenim prometnim znakom nije drukčije određeno.',
  },
  TRAM: {
    short: 'ZSPC čl. 57. st. 3.',
    source: `${ZSPC}, članak 57. stavak 3.`,
    quote:
      'Iznimno od odredaba stavka 1. i 2. ovoga članka, na raskrižju ili pri susretu s vozilom koje se kreće po tračnicama vozač je dužan propustiti takvo vozilo bez obzira s koje strane dolazi, osim ako postavljenim prometnim znakom nije drukčije određeno.',
  },
  PRIORITY_ROAD: {
    short: 'ZSPC čl. 57. st. 4.',
    source: `${ZSPC}, članak 57. stavak 4.; ${PRAV}, čl. 27., tablica 4, znak C06`,
    quote:
      'Vozač koji ulazi vozilom na cestu koja je prometnim znakom označena kao cesta s prednošću prolaska dužan je propustiti sva vozila koja se kreću tom cestom. | C06: Označava cestu ili dio ceste na kojem vozila imaju prednost prolaska prema vozilima koja se kreću cestama koje se križaju s tom cestom ili dijelom te ceste.',
  },
  SIGN_B01: {
    short: 'Pravilnik NN 92/19, znak B01',
    source: `${PRAV}, čl. 23., tablica 3, znak B01 „raskrižje s cestom s prednošću prolaska“`,
    quote: 'Označava raskrižje na kojem vozač mora dati prednost svim vozilima koja se kreću cestom na koju on nailazi.',
  },
  SIGN_B02: {
    short: 'Pravilnik NN 92/19, znak B02',
    source: `${PRAV}, čl. 23., tablica 3, znak B02 „obavezno zaustavljanje“`,
    quote:
      'Označava mjesto pred ulazom u raskrižje […] na kojem je vozač dužan zaustaviti vozilo. […] crta zaustavljanja […] označava mjesto ispred koje se vozilo mora zaustaviti kako bi propustilo vozila ili ostale sudionike u prometu koji se kreću cestom s prednošću prolaska.',
  },
  MAIN_ROAD_PLATE: {
    short: 'Pravilnik NN 92/19, dopunska ploča E14-1',
    source: `${PRAV}, čl. 38., tablica 7, dopunske ploče E14 / E14-1`,
    quote:
      'Označavaju položaj ceste s pravom prednosti. Dopunska ploča E14 postavlja se uz prometni znak »cesta s prednošću prolaska« (C06), a dopunska ploča E14-1 postavlja se uz prometne znakove »raskrižje s cestom s prednošću prolaska« (B01) i »obavezno zaustavljanje« (B02).',
  },
  BIKE_LANE: {
    short: 'ZSPC čl. 57. st. 6.',
    source: `${ZSPC}, članak 57. stavak 6.`,
    quote:
      'Vozač koji pri skretanju presijeca biciklističku stazu ili traku koja se pruža uzduž kolnika kojim se kreće, dužan je propustiti bicikle i osobna prijevozna sredstva koji se kreću po biciklističkoj stazi ili traci u istom ili suprotnom smjeru.',
  },
  LEFT_LEFT_PASS: {
    short: 'ZSPC čl. 63. st. 3.',
    source: `${ZSPC}, članak 63. stavak 3.`,
    quote:
      'Kad na raskrižju vozila dolaze iz suprotnih smjerova i skreću ulijevo, vozač mimoilazi vozilo iz suprotnog smjera na taj način što ga prolazi sa svoje desne strane.',
  },
  LIGHT_RED: {
    short: 'ZSPC čl. 59. st. 1.',
    source: `${ZSPC}, članak 59. stavak 1. točka 1.`,
    quote: 'crveno svjetlo – zabranu prolaska',
  },
  LIGHT_GREEN: {
    short: 'ZSPC čl. 59. st. 1.',
    source: `${ZSPC}, članak 59. stavak 1. točka 2.; članak 34. stavak 2.`,
    quote:
      'zeleno svjetlo – slobodan prolazak | Sudionici u prometu dužni su postupati prema značenju prometnih svjetala i kad se to značenje razlikuje od pravila o prednosti prolaska izraženom na istom mjestu drugim prometnim znakom.',
  },
  LIGHT_FLASHING_YELLOW: {
    short: 'ZSPC čl. 59. st. 3.',
    source: `${ZSPC}, članak 59. stavak 3.; članak 34. stavak 1.`,
    quote: 'Žuto treptavo svjetlo obvezuje sve sudionike u prometu da se kreću uz povećani oprez.',
  },
  OBEY_SIGNS: {
    short: 'ZSPC čl. 34.',
    source: `${ZSPC}, članak 34. stavci 1. i 2.`,
    quote:
      'Sudionici u prometu dužni su postupati u skladu s propisima o prometnim pravilima, prometnim znakovima postavljenim na cesti, prometnim svjetlima te znakovima i naredbama ovlaštenih osoba.',
  },
  EMERGENCY: {
    short: 'ZSPC čl. 149. i 152.',
    source: `${ZSPC}, članak 149. stavak 1. i članak 152. stavak 1.`,
    quote:
      'Na vozila službe hitne pomoći, […] vatrogasne službe, […] unutarnjih poslova […] kad posebnim uređajima daju svjetlosne ili zvučne znakove, ne primjenjuju se odredbe […] o propuštanju vozila i prednosti prolaska (članak 57.) | Da bi omogućili prolaz vozilima iz članaka 148., 149. i 151. ovoga Zakona, […] vozači drugih vozila [dužni su] propustiti ih i prema potrebi zaustaviti svoje vozilo dok ta vozila ne prođu',
  },
  EMERGENCY_MUTUAL: {
    short: 'ZSPC čl. 149. st. 4.',
    source: `${ZSPC}, članak 149. stavak 4.`,
    quote:
      'Glede međusobnog prava prednosti prolaska vozila iz stavka 1. i 3. ovoga članka važe odredbe ovoga Zakona o propuštanju vozila i prednosti prolaska.',
  },
  PED_UNCONTROLLED: {
    short: 'ZSPC čl. 134. st. 1.',
    source: `${ZSPC}, članak 134. stavak 1.`,
    quote:
      'Ako se na obilježenome pješačkom prijelazu prometom ne upravlja uređajima za davanje prometnih svjetala ni znacima ovlaštene osobe, vozač je dužan pješačkom prijelazu približavati se sigurnosnom brzinom tako da ne ugrožava pješake, odnosno tako da može zaustaviti svoje vozilo da bi propustio pješake koji su već stupili na pješački prijelaz.',
  },
  PED_TURNING_CONTROLLED: {
    short: 'ZSPC čl. 133. st. 2.',
    source: `${ZSPC}, članak 133. stavak 2.`,
    quote:
      'Ako se obilježeni pješački prijelaz iz stavka 1. ovoga članka nalazi na ulazu na bočnu cestu, vozač koji skreće na tu cestu dužan je kretati se smanjenom brzinom i propustiti pješake koji su već stupili ili stupaju na pješački prijelaz, a prema potrebi i zaustaviti svoje vozilo radi propuštanja pješaka.',
  },
  ROUNDABOUT_B01: {
    short: 'Pravilnik NN 92/19, znak B01',
    source: `${PRAV}, čl. 23., tablica 3, znak B01 (postavljen na svakom ulazu u kružni tok)`,
    quote: 'Označava raskrižje na kojem vozač mora dati prednost svim vozilima koja se kreću cestom na koju on nailazi.',
  },
  NO_CONFLICT: {
    short: 'ZSPC čl. 2. t. 78.',
    source: `${ZSPC}, članak 2. stavak 1. točka 78. (definicija propuštanja) – izvedeno: vozila čije se putanje ne sijeku prolaze istodobno`,
    quote:
      '»propuštanje vozila« je radnja koju su u određenim slučajevima sudionici dužni obaviti zaustavljanjem, smanjenjem brzine kretanja ili prekidanjem radnje koju izvode i to na način koji ne prisiljava druge sudionike da naglo mijenjaju smjer ili brzinu kretanja',
  },
};
