/** Kratke epizode „Dan u autoškoli“ (d002–d006): jedna priča = jedan problem. Tekst i trajanja: src/dan/build.ts */
import type { ReactNode } from 'react';
import { Car, Fotelja, FONT, Head, INK, Outdoor, Pas, Person, School, SKY, Soba } from '../dan/art';
import { blinkAt, Bubble, c01, ease, HandPhone, out, Overlay, Steam, Svg } from '../dan/kit';
import { Lijecnicko, Napredak, OtkaziDan, pressed, UplatnicaEkran, Zauzeto } from '../dan/screens';

export interface Ctx { t: number; u: number; d: number; fps: number; from: number; since: (id: string) => number; sp: (at: number, damping?: number) => number }

/** Zvukovi: [sekunde od početka dijela | negativno = udio trajanja (dodir), datoteka, glasnoća, trajanje] */
export const EPIZODA_SEG: Record<string, [number, string, number, number?][]> = {
  'dvoje-1': [[0.3, 'pop.wav', 0.4, 0.4], [-0.62, 'pop.wav', 0.5, 0.4]],
  'dvoje-2': [[0.1, 'truba.wav', 0.35], [0.5, 'pop.wav', 0.4, 0.4]],
  'ui-dvoje': [[0.8, 'truba.wav', 0.22], [-0.8, 'ding.wav', 0.45]],
  'dvoje-ok': [],
  'bolest-1': [[1.6, 'pop.wav', 0.3, 0.4]],
  'bolest-2': [[0.2, 'dan-zvono.wav', 0.25, 0.6], [1.2, 'dan-zvono.wav', 0.25, 0.6]],
  'ui-bolest': [[-0.32, 'ding.wav', 0.45]],
  'bolest-ok': [],
  'lij-1': [[-0.55, 'sudar.wav', 0.3, 0.8]],
  'lij-2': [[0.4, 'pop.wav', 0.35, 0.4]],
  'ui-lij': [[1.0, 'ding.wav', 0.5]],
  'lij-ok': [[0.5, 'pop.wav', 0.5, 0.4]],
  'pas-1': [[-0.55, 'whoosh.wav', 0.5, 1]],
  'pas-2': [[0.3, 'pop.wav', 0.4, 0.4]],
  'ui-pas': [[-0.58, 'ding.wav', 0.45]],
  'pas-ok': [[0.3, 'pop.wav', 0.4, 0.4]],
  'kol-1': [[0.5, 'pop.wav', 0.4, 0.4], [1.2, 'pop.wav', 0.4, 0.4], [1.9, 'pop.wav', 0.4, 0.4], [2.6, 'pop.wav', 0.4, 0.4]],
  'kol-2': [[0.5, 'pop.wav', 0.35, 0.4]],
  'ui-kol': [[-0.6, 'ding.wav', 0.45]],
  'kol-ok': [],
};

const Pill: React.FC<{ y?: number; boja: string; k?: number; children: string }> = ({ y = 300, boja, k = 1, children }) => {
  const w = children.length * 33 + 90;
  return k <= 0.01 ? null : (
    <g transform={`translate(540,${y}) scale(${k})`}><rect x={-w / 2} y={-58} width={w} height={116} rx={58} fill={boja} stroke={INK} strokeWidth={6} /><text y={20} fontSize={56} fontFamily={FONT} fontWeight={800} fill="#fff" textAnchor="middle">{children}</text></g>
  );
};
const Papir: React.FC<{ x: number; y: number; r?: number; s?: number; naslov: string; pecat?: [string, string, number] }> = ({ x, y, r = 0, s = 1, naslov, pecat }) => (
  <g transform={`translate(${x},${y}) rotate(${r}) scale(${s})`} strokeLinejoin="round">
    <rect x={-130} y={-170} width={260} height={340} rx={10} fill="#fff" stroke={INK} strokeWidth={6} />
    <text y={-118} fontSize={34} fontFamily={FONT} fontWeight={800} fill={INK} textAnchor="middle">{naslov}</text>
    {[-80, -48, -16, 16].map((l, i) => <path key={l} d={`M-100 ${l}h${[200, 170, 200, 120][i]}`} stroke="#b9c4d8" strokeWidth={9} strokeLinecap="round" />)}
    <path d="M-76 82h52M-50 56v52" stroke="#e23d3d" strokeWidth={18} />
    {pecat && pecat[2] > 0.01 && <g transform={`translate(10,30) rotate(-14) scale(${pecat[2]})`}><rect x={-128} y={-46} width={256} height={92} rx={14} fill="#fff" fillOpacity={0.85} stroke={pecat[1]} strokeWidth={10} /><text y={22} fontSize={60} fontFamily={FONT} fontWeight={800} fill={pecat[1]} textAnchor="middle">{pecat[0]}</text></g>}
  </g>
);
const Zzz: React.FC<{ x: number; y: number; t: number }> = ({ x, y, t }) => (
  <g fontFamily={FONT} fontWeight={800} fill="#fff" stroke={INK} strokeWidth={10} paintOrder="stroke">
    {[0, 1, 2].map((i) => { const k = (t * 0.45 + i / 3) % 1; return <text key={i} x={x + k * 130 + Math.sin(k * 7) * 16} y={y - k * 230} fontSize={46 + k * 56} opacity={Math.sin(k * Math.PI)}>Z</text>; })}
  </g>
);
/** crveni nos, šal i toplomjer – u koordinatama lika */
const Bolest: React.FC<{ toplomjer?: boolean }> = ({ toplomjer }) => (
  <g strokeLinejoin="round" stroke={INK} strokeWidth={5}>
    <path d="M-74 -506Q0 -452 74 -506L70 -462Q0 -412 -70 -462Z" fill="#f59e0b" /><path d="M28 -458l44 -10 14 128h-52z" fill="#f59e0b" /><path d="M36 -400l44 -4M40 -370l42 -4" stroke="#c97a08" strokeWidth={7} />
    <circle cx={2} cy={-562} r={17} fill="#e8514f" stroke="none" />
    {toplomjer && <g transform="translate(18,-520) rotate(24)"><rect x={0} y={-10} width={112} height={20} rx={10} fill="#fff" /><path d="M14 0h72" stroke="#e23d3d" strokeWidth={8} strokeLinecap="round" /></g>}
  </g>
);

export function epizoda(id: string, c: Ctx): ReactNode {
  const { t, u, d, fps, since, from, sp } = c;
  const T = 0.75;
  const tapK = (at: number) => (u - d * at) / T;
  const after = (at: number) => u - d * at - T * 0.45;

  // ---------- d002: dvije vožnje u isto vrijeme
  const dvoje = (faza: 0 | 1 | 2) => {
    const a = since('dvoje-1');
    const l = out((a - 0.2) / 0.5), f = faza === 0 ? out((u - d * 0.62) / 0.5) : 1;
    const ljut = faza === 1;
    const ok = faza === 2;
    const hop = (k: number) => -Math.abs(Math.sin(t * 14)) * 16 * (k > 0 && k < 1 ? 1 : 0);
    return (
      <Svg cam={[540, 960, ljut ? 1.06 : 1]}>
        <Outdoor a={SKY.dan} off={620} />
        <Car x={ok ? 400 : 540} y={1400} s={1.05} />
        <Person who="lucija" x={ok ? 640 : -200 + 400 * l} y={1500 + hop(l)} s={0.98} t={t} mood={ljut ? 'stres' : 'sretan'} blink={blinkAt(t)} look={ljut ? [0.9, 0] : [0.4, 0]}
          L={[-116, -250]} R={ljut ? [178, -430] : [112, -250]} bendL={1} bendR={-1} />
        <Person who="filip" x={ok ? 890 : 1280 - 400 * f} y={ok ? 1440 : 1500 + hop(f)} s={ok ? 0.88 : 0.98} t={t} mood={ljut ? 'stres' : 'sretan'} blink={blinkAt(t, 1.3)} look={ljut ? [-0.9, 0] : [-0.4, 0]}
          L={ljut ? [-178, -430] : [-116, -250]} R={ok ? [160 + Math.sin(t * 11) * 16, -630] : [116, -250]} bendL={1} bendR={ok ? 1 : -1} />
        <Person who="stef" x={ok ? 340 : 540} y={ok ? 1520 : 1560} s={1.06} t={t} mood={ok ? 'sretan' : f > 0.4 ? 'stres' : 'miran'} blink={blinkAt(t, 0.6)} look={ok ? [0.3, 0] : [ljut ? Math.sin(t * 9) : f > 0.3 ? 0.9 : -0.8, 0]}
          L={ok ? [-120, -250] : ljut ? [-112, -664] : [-120, -250]} R={ljut ? [112, -664] : [120, -250]} bendL={ljut ? -1 : 1} bendR={ljut ? 1 : -1} />
        {ljut && <><Bubble x={290} y={600} k={sp(from + 0.15)} text="Moj termin!" /><Bubble x={800} y={480} k={sp(from + 0.6)} text="Ne, moj!" right /></>}
        {!ok && <Pill boja="#1d4ed8">petak 10:00</Pill>}
        {ok && <><Bubble x={600} y={640} k={sp(from + 0.3)} text="10:00" right /><Bubble x={890} y={700} k={sp(from + 1.3)} text="12:00" right /></>}
      </Svg>
    );
  };

  // ---------- d003: bolestan instruktor
  const bolest = (faza: 0 | 1 | 2) => {
    const a = since('bolest-2');
    const kih = faza === 1 && a % 1.5 > 1.05 ? 1 : 0;
    const x = 540 + kih * Math.sin(t * 70) * 7;
    const imena = ['Karlo', 'Dora', 'Filip', 'Mia', 'Lucija', 'Toni'];
    return (
      <Svg cam={[540, faza === 2 ? 1000 : 960, faza === 2 ? 1.12 : 1 + 0.03 * c01(u / 4)]}>
        <Soba noc={false} />
        <Fotelja x={540} y={1500} />
        <Person who="stef" x={x} y={1560} s={1.12} t={t} mood={faza === 2 ? 'miran' : faza === 1 ? 'stres' : 'dosada'} blink={faza === 2 || kih > 0 || blinkAt(t)} look={faza === 1 ? [0.8, 0.2] : [0, 0.3]} tilt={faza === 0 ? 6 : faza === 2 ? -7 : 0}
          L={faza === 2 ? [-60, -330] : [-116, -270]} R={faza === 1 ? [148, -490] : faza === 2 ? [60, -330] : [104, -270]} bendL={1} bendR={-1}
          held={<><Bolest toplomjer={faza === 0} />{faza === 1 && <HandPhone x={156} y={-540} r={8} ring={a % 1 < 0.5 ? 1 : 0.2} on />}</>} />
        <Fotelja x={540} y={1500} prednji />
        <path d="M300 1240Q540 1170 780 1240L830 1540Q540 1610 250 1540Z" fill="#7aa7e8" stroke={INK} strokeWidth={6} strokeLinejoin="round" /><path d="M286 1320Q540 1250 794 1320M270 1420Q540 1350 812 1420M420 1206L390 1572M660 1206L690 1572" fill="none" stroke="#fff" strokeWidth={9} opacity={0.55} />
        {faza === 0 && <Pill boja="#e23d3d" k={sp(from + 1.6)}>6 vožnji danas</Pill>}
        {faza === 1 && imena.map((n, i) => <Bubble key={n} x={[210, 860, 200, 880, 230, 850][i]!} y={[300, 330, 860, 720, 1010, 900][i]!} k={sp(from + 0.15 + i * 0.32) * 0.92} text={n} right={i % 2 === 0} />)}
        {kih > 0 && <text x={540} y={560} fontSize={110} fontFamily={FONT} fontWeight={800} fill="#fff" stroke={INK} strokeWidth={16} paintOrder="stroke" textAnchor="middle">AP-ĆIH!</text>}
        {faza === 2 && <><Zzz x={660} y={800} t={t} /><g transform="translate(890,1330)"><path d="M-90 0h180M-60 0v170M60 0v170" stroke={INK} strokeWidth={12} strokeLinecap="round" /><path d="M-34 -70h68l-8 66h-52z" fill="#fff" stroke={INK} strokeWidth={5} /><Steam x={0} y={-80} t={t} /></g></>}
      </Svg>
    );
  };

  // ---------- d004: liječničko
  const lij = (faza: 0 | 1 | 2) => {
    const st = faza === 0 ? (u > d * 0.55 + 0.34 ? 1 + 1.6 * (1 - out((u - d * 0.55 - 0.34) / 0.18)) : 0) : 1;
    const ok = faza === 2;
    return (
      <Svg cam={[540, 960, 1 + 0.03 * c01(u / 4)]}>
        <Outdoor a={SKY.jutro} trees={false}><School /></Outdoor>
        <Car x={ok ? 330 : 270} y={1400} s={0.95} />
        <Person who="filip" x={ok ? 330 : 250} y={1480} s={1.02} t={t} mood={ok ? 'sretan' : st > 0 ? 'stres' : 'sretan'} blink={blinkAt(t)} look={[0.8, 0]}
          L={ok ? [-170, -640] : [-118, -250]} R={faza === 1 ? [112, -640] : [116, -250]} bendL={ok ? -1 : 1} bendR={faza === 1 ? 1 : -1} />
        <Person who="stef" x={840} y={1500} s={1.08} t={t} mood={ok ? 'sretan' : st > 0 ? 'stres' : 'miran'} blink={blinkAt(t, 0.8)} look={[-0.9, 0.2]} L={[-176, -420]} R={faza === 1 ? [112, -664] : [118, -250]} bendL={1} bendR={faza === 1 ? 1 : -1} />
        <Papir x={556} y={960} r={-5} s={1.16} naslov="LIJEČNIČKO" pecat={ok ? ['VRIJEDI', '#16a34a', sp(from + 0.45, 11)] : ['ISTEKLO', '#d02b2b', st]} />
        {faza === 1 && <Bubble x={330} y={560} k={sp(from + 0.4)} text="Stvarno?!" />}
        {ok && <Pill boja="#16a34a" k={sp(from + 0.7)}>spreman za vožnju</Pill>}
      </Svg>
    );
  };

  // ---------- d005: pas i uplatnica
  const pas = (faza: 0 | 1 | 2) => {
    const skok = faza === 0 ? ease((u - d * 0.55) / 0.35) : 1;
    const jede = skok > 0.6 && faza < 2;
    const ima = faza === 0 && skok < 0.6;
    return (
      <Svg cam={[540, 960, faza === 1 ? 1.05 : 1]}>
        <Soba zid="#f7dfc6" />
        <Person who="lucija" x={320} y={1540} s={1.14} t={t} mood={ima || faza === 2 ? 'sretan' : 'stres'} blink={blinkAt(t)} look={ima ? [0.5, 0.2] : [0.9, 0.6]}
          L={faza === 1 ? [-112, -650] : [-118, -250]} R={faza === 1 ? [112, -650] : ima ? [160, -470] : faza === 2 ? [150, -480] : [124, -250]} bendL={faza === 1 ? -1 : 1} bendR={faza === 1 ? 1 : -1}
          held={ima ? <g transform="translate(180,-520) rotate(8)"><rect x={-96} y={-58} width={192} height={116} rx={8} fill="#fff7ed" stroke={INK} strokeWidth={6} /><path d="M-76 -30h90M-76 -8h70" stroke="#fdba74" strokeWidth={10} strokeLinecap="round" /><path d="M-72 22v22M-60 22v22M-50 22v22M-36 22v22M-26 22v22M-10 22v22" stroke={INK} strokeWidth={5} /><path d="M36 -56v112" stroke="#fdba74" strokeWidth={5} strokeDasharray="8 6" /></g> : faza === 2 ? <HandPhone x={156} y={-530} r={6} on /> : null} />
        <Pas x={faza === 0 ? 860 - Math.sin(c01((u - d * 0.55) / 0.5) * Math.PI) * 230 : 820} y={1560 - (faza === 0 ? Math.sin(c01((u - d * 0.55) / 0.5) * Math.PI) * 330 : 0)} s={1.12} t={t} papir={jede} sretan={!jede} />
        {jede && [0, 1, 2, 3, 4].map((i) => { const k = (t * 0.9 + i * 0.2) % 1; return <rect key={i} x={800 + (i - 2) * 60 * (0.4 + k)} y={1330 + k * 240 - 60 * Math.sin(k * 3.1)} width={26} height={20} fill="#fff" stroke={INK} strokeWidth={4} transform={`rotate(${k * 300 + i * 50},${810 + (i - 2) * 60 * (0.4 + k)},${1340 + k * 240})`} opacity={1 - k * k} />; })}
        {faza === 0 && ima && <Pill boja="#1d4ed8" k={sp(from + 0.3)}>uplatnica za ispit</Pill>}
        {faza === 1 && <Bubble x={560} y={400} k={sp(from + 0.3)} text="Pas mi je pojeo uplatnicu..." />}
        {faza === 2 && <g transform={`translate(585,1475) scale(${sp(from + 0.3)})`}><path d="M-120 0L-90 -76H90L120 0Z" fill="#e23d3d" stroke={INK} strokeWidth={6} strokeLinejoin="round" /><path d="M-88 -76q20 -44 88 -44t88 44z" fill="#a8743d" stroke={INK} strokeWidth={6} /><text y={-22} fontSize={42} fontFamily={FONT} fontWeight={800} fill="#fff" textAnchor="middle">REX</text></g>}
      </Svg>
    );
  };

  // ---------- d006: „koliko još sati?“
  const pita = () => {
    const pop = (at: number) => { const k = sp(from + at, 13); return u > at ? k : 0; };
    return (
      <Svg cam={[540, 960, 1 + 0.04 * c01(u / 4)]}>
        <Outdoor a={SKY.popodne} off={300} trees />
        <g transform={`translate(${(1 - pop(1.9)) * 420},0)`}><Person who="lucija" x={900} y={1330} s={0.82} t={t} mood="sretan" L={[-160, -600]} R={[110, -250]} bendL={-1} look={[-0.8, 0.3]} /></g>
        <Car x={560} y={1440} s={1.12} seats={<g transform={`translate(66,${-238 + (1 - pop(1.2)) * 120}) scale(.44)`}><HeadL /></g>} />
        <Person who="stef" x={430} y={1560} s={1.14} t={t} mood={u > 2.4 ? 'stres' : u > 1 ? 'dosada' : 'miran'} blink={blinkAt(t)} look={u > 1.9 ? [0.9, -0.2] : u > 1.2 ? [-0.3, 0.8] : [-0.9, 0]} L={u > 2.4 ? [-112, -664] : [-120, -250]} R={u > 2.4 ? [112, -664] : [120, -250]} bendL={u > 2.4 ? -1 : 1} bendR={u > 2.4 ? 1 : -1} />
        <g transform={`translate(${-420 * (1 - pop(0.4))},0)`}><Person who="lucija" x={110} y={1620} s={1.02} t={t} mood="sretan" L={[-110, -250]} R={[150, -600]} bendR={1} look={[0.9, 0]} /></g>
        <Bubble x={250} y={700} k={pop(0.5) * 0.95} text="Koliko još?" /><Bubble x={600} y={560} k={pop(1.2) * 0.95} text="A sad?" /><Bubble x={850} y={690} k={pop(1.9) * 0.95} text="Još puno?" right /><Bubble x={480} y={390} k={pop(2.6)} text="Koliko još sati??" right />
      </Svg>
    );
  };
  const spava = (mir: boolean) => (
    <Svg cam={[540, 980, mir ? 1.1 : 1.02]}>
      <Soba noc zid="#7f8fc4" />
      <Fotelja x={540} y={1500} />
      <Person who="stef" x={540} y={1560} s={1.12} t={t} mood={mir ? 'miran' : 'stres'} blink={mir || u < 0.9 || blinkAt(t)} look={[0, -0.8]} tilt={mir ? -7 : 0} L={[-60, -330]} R={[60, -330]} bendL={1} bendR={-1} />
      <Fotelja x={540} y={1500} prednji />
      <path d="M300 1240Q540 1170 780 1240L830 1540Q540 1610 250 1540Z" fill="#7aa7e8" stroke={INK} strokeWidth={6} strokeLinejoin="round" /><path d="M286 1320Q540 1250 794 1320M270 1420Q540 1350 812 1420M420 1206L390 1572M660 1206L690 1572" fill="none" stroke="#fff" strokeWidth={9} opacity={0.55} />
      <rect x={-100} y={0} width={1280} height={1920} fill="#0b1235" opacity={0.2} />
      {mir ? <Zzz x={660} y={800} t={t} /> : (
        <g transform={`translate(690,470) scale(${sp(from + 0.45, 13)})`}>
          <g fill="#fff" stroke={INK} strokeWidth={6}><circle cx={-190} cy={300} r={20} /><circle cx={-150} cy={240} r={32} /><path d="M-240 60C-300 -40 -200 -140 -100 -120C-60 -220 120 -220 160 -120C280 -130 320 0 250 70C260 170 120 210 50 170C-40 220 -190 190 -190 120C-230 120 -240 90 -240 60Z" /></g>
          <g transform="translate(-90,30) scale(.95)"><HeadL /></g>
          <text x={118} y={16} fontSize={52} fontFamily={FONT} fontWeight={800} fill={INK} textAnchor="middle">Koliko</text><text x={118} y={74} fontSize={52} fontFamily={FONT} fontWeight={800} fill={INK} textAnchor="middle">još?</text>
        </g>
      )}
    </Svg>
  );

  switch (id) {
    case 'dvoje-1': return dvoje(0);
    case 'dvoje-2': return dvoje(1);
    case 'ui-dvoje': return <Overlay scene={dvoje(1)} u={u} d={d} fps={fps} label="Štefov mobitel" zoom={ease((u - 0.8) / 0.6)}><Zauzeto alarm={sp(from + 0.8, 11)} novo={ease((u - d * 0.62) / 0.35)} tap={tapK(0.8)} /></Overlay>;
    case 'dvoje-ok': return dvoje(2);
    case 'bolest-1': return bolest(0);
    case 'bolest-2': return bolest(1);
    case 'ui-bolest': return <Overlay scene={bolest(1)} u={u} d={d} fps={fps} label="Štefov mobitel" zoom={ease((u - 0.8) / 0.6)}><OtkaziDan tap={tapK(0.32)} k={after(0.32)} /></Overlay>;
    case 'bolest-ok': return bolest(2);
    case 'lij-1': return lij(0);
    case 'lij-2': return lij(1);
    case 'ui-lij': return <Overlay scene={lij(1)} u={u} d={d} fps={fps} label="Štefov mobitel" zoom={ease((u - 0.9) / 0.6)}><Lijecnicko alarm={sp(from + 1, 10)} /></Overlay>;
    case 'lij-ok': return lij(2);
    case 'pas-1': return pas(0);
    case 'pas-2': return pas(1);
    case 'ui-pas': return <Overlay scene={pas(1)} u={u} d={d} fps={fps} label="Lucijin mobitel" zoom={ease((u - 0.9) / 0.6)}><UplatnicaEkran tap={tapK(0.58)} pop={pressed(tapK(0.58)) ? sp(from + d * 0.58 + T * 0.45, 11) : 0} /></Overlay>;
    case 'pas-ok': return pas(2);
    case 'kol-1': return pita();
    case 'kol-2': return spava(false);
    case 'ui-kol': return <Overlay scene={spava(false)} u={u} d={d} fps={fps} label="Lucijin mobitel" zoom={ease((u - 0.9) / 0.6)}><Napredak h={24 + 11 * ease((u - 0.5) / (d * 0.6 - 0.2))} k={u} /></Overlay>;
    case 'kol-ok': return spava(true);
    default: throw new Error(`Nepoznat dio ${id}`);
  }
}
const HeadL: React.FC = () => <Head who="lucija" mood="sretan" look={[0.4, 0.3]} />;
