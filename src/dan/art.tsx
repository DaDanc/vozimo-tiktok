/** Crteži za „Dan u autoškoli“: likovi, auto, pozadine. Sve je vlastiti SVG. */
import type { ReactNode } from 'react';

export const INK = '#17213c';
export const FONT = 'PoppinsV, sans-serif';
export const UI = 'InterV, sans-serif';
const OL = 5;

export type Mood = 'sretan' | 'miran' | 'stres' | 'dosada';
export type Who = 'stef' | 'lucija' | 'marica' | 'filip';
type P = [number, number];

const LOOK: Record<Who, { skin: string; coat: string; coat2: string; pants: string }> = {
  stef: { skin: '#f2c19c', coat: '#2f66d8', coat2: '#234fae', pants: '#3b4560' },
  lucija: { skin: '#f6cdab', coat: '#f0716b', coat2: '#cf5650', pants: '#4a78b8' },
  filip: { skin: '#eebd96', coat: '#34a56f', coat2: '#257f54', pants: '#39435e' },
  marica: { skin: '#f4c5a3', coat: '#8a63d2', coat2: '#6d49b3', pants: '#3b4560' },
};

const Arm: React.FC<{ s: P; h: P; bend: number; color: string; skin: string }> = ({ s, h, bend, color, skin }) => {
  const A = 128, B = 118;
  let dx = h[0] - s[0], dy = h[1] - s[1];
  let d = Math.hypot(dx, dy) || 1;
  if (d > A + B - 2) { const k = (A + B - 2) / d; dx *= k; dy *= k; d = A + B - 2; }
  const H: P = [s[0] + dx, s[1] + dy];
  const a = (A * A - B * B + d * d) / (2 * d);
  const q = Math.sqrt(Math.max(0, A * A - a * a)) * bend;
  const E: P = [s[0] + (dx * a) / d - (dy * q) / d, s[1] + (dy * a) / d + (dx * q) / d];
  const path = `M${s[0]} ${s[1]}L${E[0]} ${E[1]}L${H[0]} ${H[1]}`;
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <circle cx={H[0] + (H[0] - E[0]) * 0.13} cy={H[1] + (H[1] - E[1]) * 0.13} r={25} fill={skin} stroke={INK} strokeWidth={OL} />
      <path d={path} stroke={INK} strokeWidth={56} />
      <path d={path} stroke={color} strokeWidth={46} />
    </g>
  );
};

export const Head: React.FC<{ who: Who; mood: Mood; blink?: boolean; look?: P }> = ({ who, mood, blink, look = [0, 0] }) => {
  const L = LOOK[who];
  const eye = (x: number) =>
    blink ? (
      <path d={`M${x - 14} -2q14 9 28 0`} stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
    ) : (
      <g>
        <ellipse cx={x} cy={-4} rx={17} ry={mood === 'stres' ? 21 : 18} fill="#fff" />
        <circle cx={x + look[0] * 7} cy={-3 + look[1] * 7} r={mood === 'stres' ? 6.5 : 8.5} fill={INK} />
        {mood === 'dosada' && <path d={`M${x - 20} -6h40v-20h-40z`} fill={L.skin} />}
        {mood === 'dosada' && <path d={`M${x - 18} -6h36`} stroke={INK} strokeWidth={4.5} strokeLinecap="round" />}
      </g>
    );
  const browC = who === 'stef' ? '#9aa5b8' : who === 'lucija' ? '#4a2f22' : who === 'filip' ? '#22263a' : '#8c4a1f';
  const by = mood === 'stres' ? -44 : mood === 'sretan' ? -40 : -34;
  const tilt = mood === 'stres' ? -9 : mood === 'dosada' ? 5 : 0;
  const mouth =
    mood === 'sretan' ? (
      <path d="M-26 46q26 6 52 0q-4 30 -26 30t-26 -30z" fill="#7a2230" stroke={INK} strokeWidth={4.5} strokeLinejoin="round" />
    ) : mood === 'stres' ? (
      <path d="M-24 60q8 -12 16 0t16 0t16 0" stroke={INK} strokeWidth={5.5} fill="none" strokeLinecap="round" />
    ) : mood === 'dosada' ? (
      <path d="M-18 60q18 -10 36 0" stroke={INK} strokeWidth={5.5} fill="none" strokeLinecap="round" />
    ) : (
      <path d="M-20 52q20 14 40 0" stroke={INK} strokeWidth={5.5} fill="none" strokeLinecap="round" />
    );
  return (
    <g strokeLinejoin="round">
      {who === 'lucija' && <path d="M40 -70C120 -80 138 0 112 70C104 96 84 92 88 66C96 10 70 -20 40 -40Z" fill="#6b4431" stroke={INK} strokeWidth={OL} />}
      {who === 'marica' && <circle cx={0} cy={-112} r={38} fill="#c4692b" stroke={INK} strokeWidth={OL} />}
      <circle cx={-84} cy={6} r={17} fill={L.skin} stroke={INK} strokeWidth={OL} />
      <circle cx={84} cy={6} r={17} fill={L.skin} stroke={INK} strokeWidth={OL} />
      <path d="M-82 -20C-82 -112 82 -112 82 -20C84 60 48 98 0 98C-48 98 -84 60 -82 -20Z" fill={L.skin} stroke={INK} strokeWidth={OL} />
      <circle cx={-52} cy={34} r={14} fill="#ee8f7c" opacity={0.35} />
      <circle cx={52} cy={34} r={14} fill="#ee8f7c" opacity={0.35} />
      {eye(-32)}
      {eye(32)}
      <g stroke={browC} strokeWidth={who === 'stef' ? 11 : 7} strokeLinecap="round">
        <path d={`M-48 ${by - tilt * -1}L-18 ${by + tilt * -0.4}`} />
        <path d={`M48 ${by - tilt * -1}L18 ${by + tilt * -0.4}`} />
      </g>
      {mouth}
      <path d="M-6 8q-10 22 6 22q14 0 8 -10" fill={who === 'stef' ? '#e5a27c' : 'none'} stroke={INK} strokeWidth={4.5} strokeLinecap="round" />
      {who === 'stef' && (
        <>
          <path d="M0 34C-16 26 -48 30 -58 58C-38 60 -16 60 0 48C16 60 38 60 58 58C48 30 16 26 0 34Z" fill="#dfe5ee" stroke={INK} strokeWidth={OL} />
          <path d="M-86 -26q-4 26 2 44l12 -4v-46z" fill="#cdd5e1" stroke={INK} strokeWidth={4} />
          <path d="M86 -26q4 26 -2 44l-12 -4v-46z" fill="#cdd5e1" stroke={INK} strokeWidth={4} />
          <path d="M-90 -44C-96 -128 -30 -140 12 -136C72 -130 98 -92 92 -48C30 -66 -30 -66 -90 -44Z" fill="#8b6748" stroke={INK} strokeWidth={OL} />
          <path d="M-94 -40C-60 -72 60 -72 96 -44C84 -22 -84 -18 -94 -40Z" fill="#70503a" stroke={INK} strokeWidth={OL} />
          <circle cx={4} cy={-136} r={8} fill="#70503a" stroke={INK} strokeWidth={4} />
        </>
      )}
      {who === 'lucija' && <path d="M-86 0C-104 -120 -20 -128 14 -118C80 -112 104 -60 86 4C76 -34 58 -52 34 -62C0 -34 -56 -40 -86 0Z" fill="#7c5038" stroke={INK} strokeWidth={OL} />}
      {who === 'filip' && (
        <>
          <path d="M-88 -8C-104 -70 -84 -128 -30 -126C-10 -146 30 -144 44 -124C92 -122 104 -64 88 -8C82 -34 76 -48 62 -58C30 -44 -20 -76 -40 -70C-66 -64 -80 -40 -88 -8Z" fill="#2b3047" stroke={INK} strokeWidth={OL} />
          <g fill="#c98a62">{[[-50, 22], [-38, 28], [40, 28], [52, 22]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={3.5} />)}</g>
        </>
      )}
      {who === 'marica' && (
        <>
          <path d="M-86 6C-108 -110 -30 -122 0 -118C30 -122 108 -110 86 6C80 -30 60 -58 0 -66C-60 -58 -80 -30 -86 6Z" fill="#c4692b" stroke={INK} strokeWidth={OL} />
          <g fill="none" stroke="#c0263c" strokeWidth={6}>
            <circle cx={-32} cy={-4} r={25} />
            <circle cx={32} cy={-4} r={25} />
            <path d="M-7 -6q7 -6 14 0" />
          </g>
          <circle cx={-86} cy={32} r={7} fill="#fbbf24" stroke={INK} strokeWidth={3} />
          <circle cx={86} cy={32} r={7} fill="#fbbf24" stroke={INK} strokeWidth={3} />
        </>
      )}
    </g>
  );
};

/** Lik cijelom dužinom, ishodište među stopalima, visina oko 690. L = lijevo na ekranu. */
export const Person: React.FC<{
  who: Who; x: number; y: number; s?: number; mood: Mood; blink?: boolean; look?: P; t: number;
  L: P; R: P; bendL?: number; bendR?: number; tilt?: number; held?: ReactNode; behind?: ReactNode; armLBack?: boolean;
}> = ({ who, x, y, s = 1, mood, blink, look, t, L, R, bendL = 1, bendR = -1, tilt = 0, held, behind }) => {
  const c = LOOK[who];
  const br = Math.sin(t * 2.4) * 3;
  return (
    <g transform={`translate(${x},${y}) scale(${s})`} strokeLinejoin="round">
      <ellipse cx={0} cy={4} rx={130} ry={16} fill="#0b1430" opacity={0.22} />
      {behind}
      <path d="M-62 -272L-56 -22H-10L0 -200L10 -22H56L62 -272Z" fill={c.pants} stroke={INK} strokeWidth={OL} />
      <path d="M-66 0q-4 -30 24 -30h34v30z" fill={who === 'lucija' || who === 'filip' ? '#fff' : '#5b3a26'} stroke={INK} strokeWidth={OL} />
      <path d="M66 0q4 -30 -24 -30h-34v30z" fill={who === 'lucija' || who === 'filip' ? '#fff' : '#5b3a26'} stroke={INK} strokeWidth={OL} />
      <g transform={`translate(0,${br})`}>
        <path d="M-24 -520h48v50h-48z" fill={c.skin} stroke={INK} strokeWidth={OL} />
        <path d="M-94 -440C-92 -486 -50 -496 -28 -498Q0 -470 28 -498C50 -496 92 -486 94 -440L84 -246Q0 -230 -84 -246Z" fill={c.coat} stroke={INK} strokeWidth={OL} />
        {who === 'stef' && (
          <>
            <path d="M-28 -498L0 -430L28 -498Q0 -474 -28 -498Z" fill="#fff" stroke={INK} strokeWidth={4} />
            <path d="M0 -430V-238" stroke={INK} strokeWidth={4} />
            <path d="M-66 -330h42M66 -330h-42" stroke={c.coat2} strokeWidth={8} strokeLinecap="round" />
            <rect x={26} y={-424} width={44} height={44} rx={8} fill="#1d4ed8" stroke="#fff" strokeWidth={4} />
            <text x={48} y={-390} fontSize={34} fontFamily={FONT} fontWeight={800} fill="#fff" textAnchor="middle">L</text>
          </>
        )}
        {(who === 'lucija' || who === 'filip') && (
          <>
            <path d="M-30 -496Q0 -440 30 -496" fill="none" stroke={c.coat2} strokeWidth={12} strokeLinecap="round" />
            <path d="M-12 -462v44M12 -462v44" stroke="#fff" strokeWidth={5} strokeLinecap="round" />
            {who === 'lucija' && <path d="M-64 -486V-250M64 -486V-250" stroke="#34406b" strokeWidth={18} />}
            <path d="M-46 -320h92l-10 50h-72z" fill={c.coat2} />
          </>
        )}
        {who === 'marica' && (
          <>
            <path d="M-28 -498L-14 -240H14L28 -498Q0 -470 -28 -498Z" fill="#fff4dc" stroke={INK} strokeWidth={4} />
            <path d="M-26 -486Q0 -430 26 -486" fill="none" stroke="#e8b93a" strokeWidth={6} strokeDasharray="1 9" strokeLinecap="round" />
          </>
        )}
        <g transform={`translate(0,${-584 + br * 0.6}) rotate(${tilt})`}>
          <Head who={who} mood={mood} blink={blink} look={look} />
        </g>
        <Arm s={[-84, -446]} h={L} bend={bendL} color={c.coat} skin={c.skin} />
        <Arm s={[84, -446]} h={R} bend={bendR} color={c.coat} skin={c.skin} />
        {held}
      </g>
    </g>
  );
};

/** Žuti auto autoškole, gleda desno. Ishodište: sredina, dno kotača. */
export const Car: React.FC<{ x: number; y: number; s?: number; spin?: number; lights?: boolean; seats?: ReactNode; bounce?: number }> = ({ x, y, s = 1, spin = 0, lights, seats, bounce = 0 }) => {
  const wheel = (cx: number) => (
    <g transform={`translate(${cx},-58)`}>
      <circle r={58} fill="#262c40" stroke={INK} strokeWidth={OL} />
      <circle r={36} fill="#d5dbe6" stroke={INK} strokeWidth={4} />
      <g transform={`rotate(${spin})`}>
        {[0, 72, 144, 216, 288].map((a) => (
          <path key={a} d="M0 -8V-32" stroke="#7e89a0" strokeWidth={9} strokeLinecap="round" transform={`rotate(${a})`} />
        ))}
      </g>
      <circle r={9} fill="#7e89a0" />
    </g>
  );
  return (
    <g transform={`translate(${x},${y}) scale(${s})`} strokeLinejoin="round">
      <ellipse cx={0} cy={2} rx={350} ry={18} fill="#0b1430" opacity={0.28} />
      {lights && <path d="M318 -150L900 -250V40L318 -118Z" fill="url(#beam)" />}
      <g transform={`translate(0,${bounce})`}>
        <g transform="translate(-28,-338)">
          <path d="M-20 0h40v14h-40z" fill="#3a4259" stroke={INK} strokeWidth={4} />
          <rect x={-44} y={-78} width={88} height={80} rx={12} fill="#1d4ed8" stroke={INK} strokeWidth={OL} />
          <rect x={-36} y={-70} width={72} height={64} rx={7} fill="none" stroke="#fff" strokeWidth={4} />
          <text x={0} y={-16} fontSize={60} fontFamily={FONT} fontWeight={800} fill="#fff" textAnchor="middle">L</text>
        </g>
        <path d="M-318 -62C-334 -120 -322 -186 -288 -200C-262 -262 -226 -326 -180 -326H70C116 -326 156 -270 192 -208C262 -200 318 -186 326 -140C330 -110 328 -84 318 -62Z" fill="#fbbf24" stroke={INK} strokeWidth={6} />
        <path d="M-320 -92H324C326 -80 322 -70 318 -62H-318C-322 -72 -322 -82 -320 -92Z" fill="#dd9a12" />
        <clipPath id="win"><path d="M-240 -208C-222 -254 -200 -296 -172 -296H-52V-208ZM-24 -296H64C92 -296 122 -254 148 -208H-24Z" /></clipPath>
        <g clipPath="url(#win)">
          <rect x={-260} y={-310} width={440} height={120} fill="#bfe0f5" />
          <path d="M-190 -200l60 -110h30l-60 110zM20 -200l60 -110h16l-60 110z" fill="#fff" opacity={0.5} />
          {seats}
        </g>
        <path d="M-240 -208C-222 -254 -200 -296 -172 -296H-52V-208ZM-24 -296H64C92 -296 122 -254 148 -208H-24Z" fill="none" stroke={INK} strokeWidth={OL} />
        <path d="M-38 -300V-78M166 -196C176 -150 160 -110 150 -92" stroke={INK} strokeWidth={4} fill="none" />
        <path d="M-88 -178h34M112 -178h28" stroke={INK} strokeWidth={9} strokeLinecap="round" />
        <text x={-30} y={-122} fontSize={42} fontFamily={FONT} fontWeight={800} fill={INK} textAnchor="middle" letterSpacing={1}>AUTOŠKOLA</text>
        <path d="M284 -178C308 -172 322 -160 325 -140H292Q280 -152 284 -178Z" fill={lights ? '#fff7c2' : '#fff'} stroke={INK} strokeWidth={4} />
        <path d="M-318 -172h22v44h-26z" fill="#e23d3d" stroke={INK} strokeWidth={4} />
        <path d="M158 -212l26 -18h16v26h-22z" fill="#fbbf24" stroke={INK} strokeWidth={4} />
      </g>
      <path d="M-268 -58a72 72 0 0 1 144 0zM134 -58a72 72 0 0 1 144 0z" fill={INK} />
      {wheel(-196)}
      {wheel(206)}
    </g>
  );
};

export interface Sky { top: string; bot: string; far: string; near: string; walk: string; road: string }
export const SKY: Record<'jutro' | 'dan' | 'popodne' | 'vecer' | 'noc', Sky> = {
  jutro: { top: '#8fcdf2', bot: '#fde9c8', far: '#b9d6e2', near: '#9cc0a5', walk: '#e6dccb', road: '#6a7389' },
  dan: { top: '#6dbdf0', bot: '#d9f0fb', far: '#aed2e4', near: '#8fc08f', walk: '#e4e0d6', road: '#69738b' },
  popodne: { top: '#7cb9ea', bot: '#ffe3b0', far: '#bccfd8', near: '#a3bd86', walk: '#ead9c2', road: '#6b7288' },
  vecer: { top: '#4b4f92', bot: '#f59b6b', far: '#7a6b9c', near: '#5f6a86', walk: '#b99f9c', road: '#4d5370' },
  noc: { top: '#0b1235', bot: '#25336f', far: '#1a2553', near: '#17224a', walk: '#3a4470', road: '#262f52' },
};
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mix = (a: string, b: string, k: number) => {
  const A = hex(a), B = hex(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i]! - v) * k)).join(',')})`;
};
const mixSky = (a: Sky, b: Sky, k: number): Sky =>
  Object.fromEntries((Object.keys(a) as (keyof Sky)[]).map((q) => [q, k <= 0 ? a[q] : k >= 1 ? b[q] : mix(a[q], b[q], k)])) as unknown as Sky;

const SKYLINE = [
  [0, 260, 180], [180, 180, 140], [330, 330, 200], [550, 220, 160], [720, 290, 170], [900, 200, 210], [1120, 310, 150], [1280, 240, 190],
] as const;

/** Vanjska pozadina; `off` je pomak u px (paralaksa). Rub pločnika 1180, cesta od 1290. */
export const Outdoor: React.FC<{ a: Sky; b?: Sky; k?: number; off?: number; night?: number; children?: ReactNode; trees?: boolean }> = ({ a, b, k = 0, off = 0, night = 0, children, trees = true }) => {
  const c = b ? mixSky(a, b, k) : a;
  const LEN = 1470;
  const o1 = -((off * 0.25) % LEN), o2 = -((off * 0.6) % 620), o3 = -(off % 260);
  return (
    <g>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.top} /><stop offset="1" stopColor={c.bot} /></linearGradient>
        <linearGradient id="beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff3b0" stopOpacity={0.75} /><stop offset="1" stopColor="#fff3b0" stopOpacity={0} /></linearGradient>
      </defs>
      <rect x={-600} y={-1400} width={2300} height={2600} fill={c.top} />
      <rect x={-600} y={0} width={2300} height={1200} fill="url(#sky)" />
      {night > 0 && Array.from({ length: 60 }, (_, i) => (
        <circle key={i} cx={((i * 397) % 1300) - 100} cy={((i * 211) % 1900) - 1100} r={2 + (i % 3)} fill="#fff" opacity={night * (0.35 + 0.15 * (i % 4))} />
      ))}
      {night < 0.5 && [[160, 330, 1], [760, 230, 0.8], [1240, 420, 1.1]].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x! - ((off * 0.08) % 300)},${y}) scale(${s})`} fill="#fff" opacity={0.85 * (1 - night * 2)}>
          <circle cx={0} cy={0} r={42} /><circle cx={52} cy={-18} r={56} /><circle cx={112} cy={0} r={40} /><rect x={-10} y={4} width={130} height={38} rx={19} />
        </g>
      ))}
      {[0, 1, 2].map((r) => (
        <g key={r} transform={`translate(${o1 + r * LEN - 300},0)`}>
          {SKYLINE.map(([x, h, w], i) => (
            <g key={i}>
              <rect x={x} y={1120 - h} width={w} height={h + 80} fill={c.far} />
              {Array.from({ length: 6 }, (_, j) => (
                <rect key={j} x={x + 26 + (j % 2) * (w / 2)} y={1120 - h + 34 + Math.floor(j / 2) * 62} width={30} height={36} rx={4}
                  fill={night > 0.3 && (i + j) % 3 !== 0 ? '#ffd873' : '#fff'} opacity={night > 0.3 ? 0.8 : 0.28} />
              ))}
            </g>
          ))}
        </g>
      ))}
      {trees && [0, 1, 2, 3].map((r) => (
        <g key={r} transform={`translate(${o2 + r * 620 - 420},0)`}>
          <rect x={92} y={1040} width={18} height={150} fill="#7a5a44" />
          <circle cx={100} cy={990} r={86} fill={c.near} /><circle cx={52} cy={1040} r={58} fill={c.near} /><circle cx={150} cy={1036} r={62} fill={c.near} />
        </g>
      ))}
      <rect x={-600} y={1170} width={2300} height={130} fill={c.walk} />
      {children}
      <rect x={-600} y={1286} width={2300} height={18} fill={mix('#ffffff', '#5a648c', night)} />
      <rect x={-600} y={1300} width={2300} height={1000} fill={c.road} />
      {Array.from({ length: 11 }, (_, i) => (
        <rect key={i} x={o3 + i * 260 - 620} y={1690} width={150} height={20} rx={6} fill="#fff" opacity={0.75 - night * 0.35} />
      ))}
    </g>
  );
};

/** Zgrada autoškole. */
export const School: React.FC<{ night?: number }> = ({ night = 0 }) => (
  <g strokeLinejoin="round">
    <rect x={90} y={430} width={1100} height={760} fill={mix('#f4e3c8', '#3c4676', night)} stroke={INK} strokeWidth={5} />
    <path d="M60 430h1160v-46h-1160z" fill={mix('#c96a4a', '#4a3f68', night)} stroke={INK} strokeWidth={5} />
    <rect x={250} y={478} width={760} height={136} rx={18} fill="#1e3a8a" stroke={INK} strokeWidth={5} />
    <text x={630} y={578} fontSize={98} fontFamily={FONT} fontWeight={800} fill="#fff" textAnchor="middle" letterSpacing={4}>AUTOŠKOLA</text>
    {[180, 780].map((x) => (
      <g key={x}>
        <rect x={x} y={680} width={300} height={290} rx={8} fill={night > 0.5 ? '#ffd873' : '#bfe0f5'} stroke={INK} strokeWidth={5} />
        <path d={`M${x + 40} 970l130 -290h50l-130 290z`} fill="#fff" opacity={0.35} />
        <path d={`M${x + 150} 680v290M${x - 14} 972h328`} stroke={INK} strokeWidth={6} />
      </g>
    ))}
    <rect x={540} y={690} width={180} height={500} fill="#2f66d8" stroke={INK} strokeWidth={5} />
    <rect x={568} y={724} width={124} height={210} rx={6} fill={night > 0.5 ? '#ffd873' : '#d8eefb'} stroke={INK} strokeWidth={4} />
    <circle cx={696} cy={980} r={10} fill="#fbbf24" stroke={INK} strokeWidth={3} />
  </g>
);

export const LogoIcon: React.FC<{ size: number; dark?: boolean; x?: number; y?: number }> = ({ size, dark, x, y }) => (
  <svg viewBox="0 0 100 100" width={size} height={size} x={x} y={y}>
    <path d="M8 14h24l24 72H40Z" fill={dark ? '#60A5FA' : '#3B82F6'} stroke={dark ? '#60A5FA' : '#3B82F6'} strokeWidth={4} strokeLinejoin="round" />
    <path d="M68 14h24L60 86H40Z" fill={dark ? '#fff' : '#1E3A8A'} stroke={dark ? '#fff' : '#1E3A8A'} strokeWidth={4} strokeLinejoin="round" />
    <path d="M79 21 52 80" stroke={dark ? '#1E3A8A' : '#fff'} strokeWidth={3.5} strokeDasharray="7 6" strokeLinecap="round" />
  </svg>
);

/** Soba (dnevni boravak), pod od y=1300. */
export const Soba: React.FC<{ noc?: boolean; zid?: string }> = ({ noc, zid = '#cfe6dd' }) => (
  <g strokeLinejoin="round">
    <rect x={-100} width={1280} height={1920} fill={zid} />
    {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={(i % 4) * 300 + (Math.floor(i / 4) % 2) * 150} cy={330 + Math.floor(i / 4) * 260} r={14} fill="#fff" opacity={0.35} />)}
    <rect x={90} y={360} width={360} height={380} rx={10} fill={noc ? '#2f3a72' : '#bfe0f5'} stroke={INK} strokeWidth={7} />
    {noc ? <circle cx={350} cy={450} r={36} fill="#ffeeb0" /> : <g fill="#fff"><circle cx={210} cy={470} r={28} /><circle cx={250} cy={456} r={38} /><circle cx={292} cy={472} r={26} /></g>}
    <path d="M94 736v-90h80v-50h90v70h90v-40h92v110z" fill={noc ? '#1b2450' : '#9cc3d6'} />
    <path d="M270 360v380M90 550h360" stroke={INK} strokeWidth={7} />
    <path d="M60 330h420M80 336C110 480 90 640 60 780H30V336zM460 336C430 480 450 640 480 780h30V336z" fill="#f0a45d" stroke={INK} strokeWidth={6} />
    <g><rect x={690} y={380} width={250} height={190} rx={8} fill="#fff" stroke={INK} strokeWidth={7} /><path d="M700 562l70-90 50 50 40-44 72 84z" fill="#8fc08f" /><circle cx={890} cy={430} r={20} fill="#fbbf24" /></g>
    <rect x={-100} y={1300} width={1280} height={700} fill="#c98a55" stroke={INK} strokeWidth={6} />
    {[1400, 1520, 1660, 1810].map((y) => <path key={y} d={`M-100 ${y}h1280`} stroke="#a86c3d" strokeWidth={6} />)}
    <ellipse cx={540} cy={1470} rx={500} ry={90} fill="#e8d3f2" stroke={INK} strokeWidth={5} /><ellipse cx={540} cy={1470} rx={420} ry={66} fill="none" stroke="#c7a5dc" strokeWidth={8} />
  </g>
);

/** Fotelja; ishodište na podu u sredini. */
export const Fotelja: React.FC<{ x: number; y: number; prednji?: boolean }> = ({ x, y, prednji }) => (
  <g transform={`translate(${x},${y})`} strokeLinejoin="round" stroke={INK} strokeWidth={6}>
    {!prednji ? (
      <><path d="M-250 -60V-560Q-250 -690 -120 -690H120Q250 -690 250 -560V-60Z" fill="#d5493f" /><path d="M-160 -600V-300M0 -620V-300M160 -600V-300" stroke="#a9352d" /></>
    ) : (
      <><rect x={-230} y={-210} width={460} height={150} rx={30} fill="#e2594e" /><path d="M-320 -20V-330Q-320 -390 -262 -390T-204 -330V-20ZM320 -20V-330Q320 -390 262 -390T204 -330V-20Z" fill="#d5493f" /><path d="M-280 -20v30M280 -20v30" strokeWidth={26} /></>
    )}
  </g>
);

/** Pas, sjedi i gleda ravno. Ishodište na podu. */
export const Pas: React.FC<{ x: number; y: number; s?: number; t: number; papir?: boolean; sretan?: boolean }> = ({ x, y, s = 1, t, papir, sretan }) => {
  const c = '#d99a56', c2 = '#fbe6c8';
  return (
    <g transform={`translate(${x},${y}) scale(${s})`} strokeLinejoin="round" stroke={INK} strokeWidth={6}>
      <ellipse cx={0} cy={2} rx={150} ry={16} fill="#0b1430" opacity={0.2} stroke="none" />
      <path d="M96 -50C170 -50 190 -120 176 -170" fill="none" strokeWidth={40} strokeLinecap="round" transform={`rotate(${Math.sin(t * 12) * 12},96,-50)`} />
      <path d="M96 -50C170 -50 190 -120 176 -170" fill="none" stroke={c} strokeWidth={28} strokeLinecap="round" transform={`rotate(${Math.sin(t * 12) * 12},96,-50)`} />
      <path d="M-110 0C-130 -120 -80 -240 0 -240S130 -120 110 0Z" fill={c} /><path d="M-52 0C-60 -90 -40 -170 0 -170S60 -90 52 0Z" fill={c2} strokeWidth={4} />
      <path d="M-86 0q0 -34 34 -34t34 34zM86 0q0 -34 -34 -34t-34 34z" fill={c2} />
      <g transform={`translate(0,${-300 + Math.sin(t * (papir ? 14 : 3)) * (papir ? 5 : 2)})`}>
        <path d="M-90 -50C-150 -80 -170 20 -130 70C-100 60 -84 20 -80 -10ZM90 -50C150 -80 170 20 130 70C100 60 84 20 80 -10Z" fill="#a86c3d" />
        <path d="M-104 0C-104 -100 104 -100 104 0C104 80 60 100 0 100S-104 80 -104 0Z" fill={c} />
        <path d="M-56 50C-56 0 56 0 56 50S30 98 0 98S-56 90 -56 50Z" fill={c2} strokeWidth={4} />
        <circle cx={-42} cy={-14} r={13} fill={INK} stroke="none" /><circle cx={42} cy={-14} r={13} fill={INK} stroke="none" /><circle cx={-38} cy={-19} r={4.500} fill="#fff" stroke="none" /><circle cx={46} cy={-19} r={4.500} fill="#fff" stroke="none" />
        <path d="M-20 18h40q0 24 -20 24t-20 -24z" fill={INK} />
        {sretan && <path d="M-14 66h28v22q0 18 -14 18t-14 -18z" fill="#ef7f86" strokeWidth={4} />}
        <path d="M0 40v18q-14 14 -30 6M0 58q14 14 30 6" fill="none" strokeWidth={5} strokeLinecap="round" />
        {papir && <g transform="translate(0,74) rotate(-6)"><path d="M-110 -26L-70 -40L-20 -30L30 -42L112 -28L98 10L112 40L40 34L10 48L-40 36L-104 44L-92 8Z" fill="#fff" /><path d="M-76 -8h70M-70 14h46M24 -6h60" stroke="#9fb0cc" strokeWidth={6} strokeLinecap="round" /></g>}
      </g>
    </g>
  );
};
