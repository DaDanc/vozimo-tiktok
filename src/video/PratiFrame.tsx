/**
 * Crtanje jednog kadra formata „Prati bijeli auto“ – čisti React (bez Remotiona), da se može pregledati i bez rendera.
 * `t` = vrijeme u sekundama, `pop(start)` = 0→1 animacija pojavljivanja (Remotion spring ili jednostavna krivulja).
 */
import { actorAt, blinkAt, lightAt } from './prati-motion';
import type { Actor, Feature, PratiProps } from './prati-types';
import { H, HERO_Y, LANE_W, ROAD_C, ROAD_L, ROAD_R, W, WALK_W } from './prati-types';

const C = { bg: '#0b1a2e', block: ['#13294a', '#173257', '#112440'], roof: '#1d3d66', walk: '#b9c3d0', curb: '#e2e8f0', road: '#2a313d', light: '#7dd3fc', dark: '#0f2a4a' };
/** povećanje svijeta oko bijelog auta */
const Z = 1.5;
const hash = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/** vozimo.eu logo (ikona + tekst, kao na bannerima profila). */
const Logo: React.FC<{ y: number; logoFont: string }> = ({ y, logoFont }) => (
  <g transform={`translate(${W / 2 - 205}, ${y - 44})`}>
    <g transform="scale(0.88)">
      <path d="M8 14h24l24 72H40Z" fill="#60A5FA" stroke="#60A5FA" strokeWidth={4} strokeLinejoin="round" />
      <path d="M68 14h24L60 86H40Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
      <path d="M79 21 52 80" stroke="#1E3A8A" strokeWidth={3.5} strokeDasharray="7 6" strokeLinecap="round" />
    </g>
    <text x={102} y={70} fontSize={76} fontWeight={800} fontFamily={logoFont} letterSpacing={-1}>
      <tspan fill="#fff">vozimo</tspan>
      <tspan fill="#60A5FA">.eu</tspan>
    </text>
  </g>
);

export const PratiFrame: React.FC<{ p: PratiProps; t: number; font: string; logoFont?: string; pop: (start: number) => number }> = ({ p, t, font, logoFont, pop }) => {
  const hero = p.actors.find((a) => a.hero)!;
  const cam = actorAt(hero, Math.min(t, p.endStart)).s;
  const Y = (s: number) => HERO_Y - (s - cam);
  const sTop = cam + HERO_Y / Z + 200; // najdalje što se vidi
  const sBot = cam - (H - HERO_Y) / Z - 200;
  const visible = (s0: number, s1 = s0) => s1 > sBot && s0 < sTop;
  const endT = t - p.endStart;
  const hookOn = p.audio.find((a) => a.key === 'hook');
  const glow = t < 3 ? 0.5 + 0.5 * Math.sin(t * 6) : 0;

  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ fontFamily: font }}>
      <defs>
        <linearGradient id="top" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#081a33" stopOpacity={0.97} />
          <stop offset="0.65" stopColor="#081a33" stopOpacity={0.75} />
          <stop offset="1" stopColor="#081a33" stopOpacity={0} />
        </linearGradient>
        <filter id="noise" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3" />
          <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.55 -0.2" />
        </filter>
        <pattern id="asphalt" width="256" height="256" patternUnits="userSpaceOnUse">
          <rect width="256" height="256" filter="url(#noise)" opacity={0.22} />
        </pattern>
        <pattern id="tiles" width="60" height="60" patternUnits="userSpaceOnUse">
          <rect width="60" height="60" fill="#c3ccd8" />
          <path d="M0 0H60M0 0V60" stroke="#a7b2c1" strokeWidth={2} />
        </pattern>
        <linearGradient id="carShade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity={0.35} />
          <stop offset="0.22" stopColor="#fff" stopOpacity={0.18} />
          <stop offset="0.5" stopColor="#fff" stopOpacity={0.32} />
          <stop offset="0.78" stopColor="#fff" stopOpacity={0.12} />
          <stop offset="1" stopColor="#000" stopOpacity={0.35} />
        </linearGradient>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#334155" />
          <stop offset="0.45" stopColor="#0f172a" />
          <stop offset="0.5" stopColor="#64748b" />
          <stop offset="0.56" stopColor="#0f172a" />
          <stop offset="1" stopColor="#1e293b" />
        </linearGradient>
        <radialGradient id="tree" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#4ade80" />
          <stop offset="0.6" stopColor="#2f7d4a" />
          <stop offset="1" stopColor="#1f5a35" />
        </radialGradient>
        <linearGradient id="roof" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3b4a5e" />
          <stop offset="1" stopColor="#273344" />
        </linearGradient>
        <filter id="blur8" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
        <filter id="sh" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#000" floodOpacity="0.45" />
        </filter>
      </defs>
      <rect width={W} height={H} fill={C.bg} />
      <g transform={`translate(${W / 2} ${HERO_Y}) scale(${Z}) translate(${-W / 2} ${-HERO_Y})`}>
      <City cam={cam} Y={Y} sTop={sTop} sBot={sBot} />
      {/* nogostupi i kolnik */}
      <g transform={`translate(0 ${cam % 60})`}>
        <rect x={ROAD_L - WALK_W} y={-H} width={WALK_W} height={3 * H} fill="url(#tiles)" />
        <rect x={ROAD_R} y={-H} width={WALK_W} height={3 * H} fill="url(#tiles)" />
      </g>
      <rect x={ROAD_L} y={-H} width={ROAD_R - ROAD_L} height={3 * H} fill={C.road} />
      <g transform={`translate(0 ${cam % 256})`}>
        <rect x={ROAD_L} y={-H} width={ROAD_R - ROAD_L} height={3 * H} fill="url(#asphalt)" />
      </g>
      {/* tamniji tragovi kotača */}
      {[ROAD_C + 38, ROAD_C + LANE_W - 38, ROAD_C - 38, ROAD_C - LANE_W + 38].map((x) => (
        <rect key={x} x={x - 14} y={-H} width={28} height={3 * H} fill="#000" opacity={0.08} />
      ))}
      {p.features.filter((f) => f.type === 'busbay' && visible(f.s0, f.s1)).map((f, i) => {
        const b = f as Extract<Feature, { type: 'busbay' }>;
        const x2 = ROAD_R + 112;
        return (
          <polygon
            key={`bay${i}`}
            points={`${ROAD_R},${Y(b.s0)} ${x2},${Y(b.s0 + 90)} ${x2},${Y(b.s1 - 90)} ${ROAD_R},${Y(b.s1)}`}
            fill={C.road}
          />
        );
      })}
      <rect x={ROAD_L} y={-H} width={10} height={3 * H} fill="#000" opacity={0.25} />
      <rect x={ROAD_R - 10} y={-H} width={10} height={3 * H} fill="#000" opacity={0.25} />
      <line x1={ROAD_L - 5} y1={-H} x2={ROAD_L - 5} y2={2 * H} stroke={C.curb} strokeWidth={10} />
      <line x1={ROAD_R + 5} y1={-H} x2={ROAD_R + 5} y2={2 * H} stroke={C.curb} strokeWidth={10} />
      <line x1={ROAD_L + 18} y1={-H} x2={ROAD_L + 18} y2={2 * H} stroke="#e5e7eb" strokeWidth={5} opacity={0.8} />
      <line x1={ROAD_R - 18} y1={-H} x2={ROAD_R - 18} y2={2 * H} stroke="#e5e7eb" strokeWidth={5} opacity={0.8} />
      {/* središnja isprekidana crta (pomiče se s kamerom) */}
      <line x1={ROAD_C} y1={-H} x2={ROAD_C} y2={2 * H} stroke="#f8fafc" strokeWidth={9} strokeDasharray="70 55" strokeDashoffset={-((cam % 125) + 125) % 125} />
      {p.features.map((f, i) => (
        <FeatureEl key={i} f={f} t={t} Y={Y} visible={visible} font={font} />
      ))}
      {p.actors
        .filter((a) => !a.hero)
        .sort((a, b) => (a.kind === 'pjesak' ? -1 : 0) - (b.kind === 'pjesak' ? -1 : 0))
        .map((a) => (
          <ActorEl key={a.id} a={a} t={t} Y={Y} />
        ))}
      {glow > 0 && (() => {
        const h = actorAt(hero, t);
        return <ellipse cx={h.x} cy={Y(h.s)} rx={70} ry={110} fill="none" stroke="#fde047" strokeWidth={6} opacity={0.35 + 0.5 * glow} />;
      })()}
      <ActorEl a={hero} t={t} Y={Y} />
      </g>
      {/* naslov */}
      <rect width={W} height={600} fill="url(#top)" />
      <Logo y={92} logoFont={logoFont ?? font} />
      <text x={W / 2} y={232} fontSize={92} fontWeight={800} fill="#fff" textAnchor="middle" fontStyle="italic" letterSpacing={-1}>
        {p.title}
      </text>
      <g transform={`translate(${W / 2}, 330) rotate(-2.5) scale(${pop(0.15)})`}>
        <rect x={-470} y={-52} width={940} height={98} rx={14} fill={C.light} filter="url(#sh)" />
        <text y={18} fontSize={50} fontWeight={800} fill={C.dark} textAnchor="middle">
          {p.badge}
        </text>
      </g>
      {hookOn && <Subtitle a={hookOn} t={t} />}
      {endT > 0 && <EndCard p={p} t={t} pop={pop} />}
    </svg>
  );
};

const City: React.FC<{ cam: number; Y: (s: number) => number; sTop: number; sBot: number }> = ({ Y, sTop, sBot }) => {
  const els: React.ReactNode[] = [];
  const step = 380;
  for (let k = Math.floor(sBot / step); k * step < sTop; k++) {
    for (const side of [0, 1]) {
      const r = hash(k * 2 + side);
      const r2 = hash(k * 7 + side * 3 + 1);
      // travnjak uz nogostup
      const gx0 = side ? ROAD_R + WALK_W : -300;
      const gx1 = side ? W + 300 : ROAD_L - WALK_W;
      els.push(<rect key={`g${k}${side}`} x={gx0} y={Y((k + 1) * step)} width={gx1 - gx0} height={step + 1} fill="#24452f" />);
      const x0 = side ? ROAD_R + WALK_W + 46 : -300;
      const x1 = side ? W + 300 : ROAD_L - WALK_W - 46;
      const y1 = Y(k * step + 40);
      const y0 = Y((k + 1) * step - 20);
      // sjena zgrade, zgrada, krov s detaljima
      els.push(<rect key={`s${k}${side}`} x={x0 + (side ? -16 : 16)} y={y0 + 22} width={x1 - x0} height={y1 - y0} fill="#000" opacity={0.35} filter="url(#blur8)" />);
      els.push(<rect key={`b${k}${side}`} x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx={6} fill={C.block[Math.floor(r * 3)]} />);
      els.push(<rect key={`r${k}${side}`} x={x0 + 14} y={y0 + 14} width={x1 - x0 - 28} height={y1 - y0 - 28} rx={4} fill="url(#roof)" />);
      for (let u = 0; u < 3; u++) {
        const ux = side ? x0 + 50 + u * 70 : x1 - 80 - u * 70;
        els.push(<rect key={`ac${k}${side}${u}`} x={ux} y={y0 + 50 + r2 * 120 + u * 30} width={44} height={34} rx={4} fill="#94a3b8" stroke="#475569" strokeWidth={3} />);
      }
      // drveće
      for (const off of [90, 260]) {
        if (hash(k * 13 + side * 5 + off) < 0.3) continue;
        const tx = side ? ROAD_R + WALK_W + 22 : ROAD_L - WALK_W - 22;
        const ty = Y(k * step + off);
        els.push(<circle key={`ts${k}${side}${off}`} cx={tx + 10} cy={ty + 12} r={40} fill="#000" opacity={0.35} filter="url(#blur8)" />);
        els.push(<circle key={`t${k}${side}${off}`} cx={tx} cy={ty} r={38} fill="url(#tree)" />);
      }
    }
  }
  return <g>{els}</g>;
};

const FeatureEl: React.FC<{ f: Feature; t: number; Y: (s: number) => number; visible: (a: number, b?: number) => boolean; font: string }> = ({ f, t, Y, visible }) => {
  if (f.type === 'crosswalk') {
    if (!visible(f.s - 100, f.s + 200)) return null;
    const stripes = [];
    for (let x = ROAD_L + 14; x < ROAD_R - 20; x += 40) stripes.push(<rect key={x} x={x} y={Y(f.s + 95)} width={24} height={95} fill="#f1f5f9" />);
    return (
      <g>
        {stripes}
        {f.sign && <Sign x={ROAD_R + 68} y={Y(f.s - 40)} kind="ped" />}
      </g>
    );
  }
  if (f.type === 'stopline') {
    if (!visible(f.s)) return null;
    return <rect x={ROAD_C + 6} y={Y(f.s) - 7} width={LANE_W - 12} height={14} fill="#f8fafc" />;
  }
  if (f.type === 'light') {
    if (!visible(f.s - 100, f.s + 100)) return null;
    const c = lightAt(f, t);
    const on = (k: string) => (k === 'r' ? c === 'red' || c === 'redyellow' : k === 'y' ? c === 'yellow' || c === 'redyellow' : c === 'green');
    const cx = ROAD_R + 40;
    const cy = Y(f.s) + 40;
    return (
      <g filter="url(#sh)">
        <rect x={cx - 24} y={cy - 70} width={48} height={140} rx={10} fill="#0b1220" />
        <circle cx={cx} cy={cy - 42} r={16} fill={on('r') ? '#ef4444' : '#3b1d1d'} />
        <circle cx={cx} cy={cy} r={16} fill={on('y') ? '#facc15' : '#3b351d'} />
        <circle cx={cx} cy={cy + 42} r={16} fill={on('g') ? '#22c55e' : '#1d3b25'} />
        {(['r', 'y', 'g'] as const).map((k, i) => (on(k) ? <circle key={k} cx={cx} cy={cy - 42 + 42 * i} r={30} fill={k === 'r' ? '#ef4444' : k === 'y' ? '#facc15' : '#22c55e'} opacity={0.25} /> : null))}
      </g>
    );
  }
  if (f.type === 'busstop') {
    if (!visible(f.s0, f.s1)) return null;
    const y0 = Y(f.s1);
    const y1 = Y(f.s0);
    return (
      <g>
        <rect x={ROAD_C + 12} y={y0} width={LANE_W - 22} height={y1 - y0} fill="none" stroke="#facc15" strokeWidth={7} strokeDasharray="30 22" />
        <text x={ROAD_C + LANE_W / 2} y={(y0 + y1) / 2} fontSize={64} fontWeight={800} fill="#facc15" textAnchor="middle" transform={`rotate(-90 ${ROAD_C + LANE_W / 2} ${(y0 + y1) / 2})`} dominantBaseline="middle">
          BUS
        </text>
        <Sign x={ROAD_R + 68} y={y0 + 40} kind="bus" />
      </g>
    );
  }
  if (f.type === 'busbay') {
    if (!visible(f.s0, f.s1)) return null;
    return <Sign x={ROAD_R + 142} y={Y(f.s1) + 70} kind="bus" />;
  }
  return null;
};

/** Pogled odozgo na znak: plava ploča (C02 pješački prijelaz / autobusno stajalište). */
const Sign: React.FC<{ x: number; y: number; kind: 'ped' | 'bus' }> = ({ x, y, kind }) => (
  <g transform={`translate(${x}, ${y})`} filter="url(#sh)">
    <rect x={-30} y={-30} width={60} height={60} rx={6} fill="#1d4ed8" stroke="#fff" strokeWidth={4} />
    {kind === 'ped' ? (
      <>
        <polygon points="0,-20 20,16 -20,16" fill="#fff" />
        <circle cx={0} cy={-3} r={4} fill="#111827" />
        <path d="M0,1 L0,9 M0,9 L-5,15 M0,9 L5,15 M-6,4 L6,4" stroke="#111827" strokeWidth={2.6} strokeLinecap="round" />
      </>
    ) : (
      <text y={9} fontSize={22} fontWeight={800} fill="#fff" textAnchor="middle">
        BUS
      </text>
    )}
  </g>
);

const ActorEl: React.FC<{ a: Actor; t: number; Y: (s: number) => number }> = ({ a, t, Y }) => {
  if ((a.visibleFrom !== undefined && t < a.visibleFrom) || (a.visibleTo !== undefined && t > a.visibleTo)) return null;
  const st = actorAt(a, t);
  const y = Y(st.s);
  if (y < -400 || y > H + 400) return null;
  const { len: L, wid: Wd } = a;
  if (a.kind === 'pjesak') {
    const phase = Math.sin(t * 10) * (st.v !== 0 || actorAt(a, t + 0.05).x !== st.x ? 6 : 0);
    return (
      <g transform={`translate(${st.x}, ${y}) rotate(${st.heading})`} filter="url(#sh)">
        <ellipse cx={-9} cy={phase} rx={6} ry={9} fill="#1f2937" />
        <ellipse cx={9} cy={-phase} rx={6} ry={9} fill="#1f2937" />
        <ellipse rx={Wd / 2} ry={12} fill={a.color} />
        <circle r={11} fill="#3b2a1e" />
      </g>
    );
  }
  if (a.kind === 'bicikl') {
    const pedal = Math.sin(t * 12) * 5;
    return (
      <g transform={`translate(${st.x}, ${y}) rotate(${st.heading})`}>
        <ellipse cx={4} cy={8} rx={16} ry={34} fill="#000" opacity={0.3} filter="url(#blur8)" />
        <rect x={-3} y={-L / 2} width={6} height={L} rx={3} fill="#111827" />
        <rect x={-14} y={-L / 2 + 12} width={28} height={4} rx={2} fill="#374151" />
        <ellipse cx={-8} cy={pedal} rx={4} ry={7} fill="#1f2937" />
        <ellipse cx={8} cy={-pedal} rx={4} ry={7} fill="#1f2937" />
        <ellipse cx={0} cy={2} rx={14} ry={11} fill={a.color} />
        <circle cx={0} cy={-6} r={9} fill="#e11d48" stroke="#fff" strokeWidth={2} />
      </g>
    );
  }
  // kočnice: usporava ili stoji
  const prev = actorAt(a, t - 0.06);
  const braking = Math.abs(st.v) < Math.abs(prev.v) - 2 || (Math.abs(st.v) < 1 && t > (a.keys[0]?.t ?? 0) + 0.1 && a.kind !== 'bus');
  const blink = blinkAt(a, t);
  const blinkOn = blink && Math.floor(t / 0.33) % 2 === 0;
  const isBus = a.kind === 'bus' || a.kind === 'djeca';
  const isVan = a.kind === 'kombi' || a.kind === 'hitna';
  const siren = a.kind === 'hitna' && Math.floor(t * 6) % 2 === 0;
  const corners: [number, number][] = [
    [-Wd / 2 + 4, -L / 2 + 8],
    [Wd / 2 - 4, -L / 2 + 8],
    [-Wd / 2 + 4, L / 2 - 8],
    [Wd / 2 - 4, L / 2 - 8],
  ];
  const lit = corners.filter(([cx]) => (blink === 'both' ? true : blink === 'left' ? cx < 0 : cx > 0));
  return (
    <g transform={`translate(${st.x}, ${y}) rotate(${st.heading})`}>
      <rect x={-Wd / 2 + 6} y={-L / 2 + 14} width={Wd} height={L} rx={22} fill="#000" opacity={0.45} filter="url(#blur8)" />
      <rect x={-Wd / 2} y={-L / 2} width={Wd} height={L} rx={isBus ? 12 : isVan ? 12 : 22} fill={a.color} stroke="#0f172a" strokeWidth={2.5} />
      <rect x={-Wd / 2} y={-L / 2} width={Wd} height={L} rx={isBus ? 12 : isVan ? 12 : 22} fill="url(#carShade)" />
      {isBus ? (
        <>
          <rect x={-Wd / 2 + 10} y={-L / 2 + 14} width={Wd - 20} height={L - 28} rx={8} fill="#fff" opacity={0.9} />
          {[0.2, 0.4, 0.6, 0.8].map((k) => (
            <rect key={k} x={-14} y={-L / 2 + L * k - 18} width={28} height={36} rx={4} fill="#cbd5e1" />
          ))}
        </>
      ) : isVan ? (
        <>
          <rect x={-Wd / 2 + 8} y={-L / 2 + 10} width={Wd - 16} height={26} rx={6} fill="#0f172a" opacity={0.8} />
          <rect x={-Wd / 2 + 6} y={-L / 2 + 44} width={Wd - 12} height={L - 54} rx={6} fill="#000" opacity={0.08} />
        </>
      ) : (
        <>
          <path d={`M${-Wd / 2 + 8},${-L / 2 + 50} Q0,${-L / 2 + 30} ${Wd / 2 - 8},${-L / 2 + 50} L${Wd / 2 - 12},${-L / 2 + 74} L${-Wd / 2 + 12},${-L / 2 + 74} Z`} fill="url(#glass)" />
          <rect x={-Wd / 2 + 12} y={-L / 2 + 76} width={Wd - 24} height={36} rx={8} fill="#fff" opacity={0.12} />
          <path d={`M${-Wd / 2 + 7},${-L / 2 + 76} L${-Wd / 2 + 11},${L / 2 - 34} M${Wd / 2 - 7},${-L / 2 + 76} L${Wd / 2 - 11},${L / 2 - 34}`} stroke="#0f172a" strokeWidth={5} opacity={0.7} />
          <path d={`M${-Wd / 2 + 12},${L / 2 - 30} L${Wd / 2 - 12},${L / 2 - 30} L${Wd / 2 - 9},${L / 2 - 14} L${-Wd / 2 + 9},${L / 2 - 14} Z`} fill="url(#glass)" />
          <rect x={-Wd / 2 - 7} y={-L / 2 + 50} width={9} height={7} rx={3} fill={a.color} stroke="#0f172a" strokeWidth={2} />
          <rect x={Wd / 2 - 2} y={-L / 2 + 50} width={9} height={7} rx={3} fill={a.color} stroke="#0f172a" strokeWidth={2} />
        </>
      )}
      {a.kind === 'hitna' && (
        <g>
          <rect x={-Wd / 2} y={-10} width={Wd} height={14} fill="#dc2626" />
          <rect x={-8} y={-L / 2 + 48} width={16} height={34} fill="#dc2626" />
          <rect x={-22} y={-8 - 4} width={44} height={8} fill="#dc2626" opacity={0} />
          <rect x={-Wd / 2 + 8} y={-L / 2 + 38} width={Wd - 16} height={10} rx={4} fill={siren ? '#3b82f6' : '#1e3a8a'} />
          <circle cx={siren ? -Wd / 2 + 14 : Wd / 2 - 14} cy={-L / 2 + 43} r={42} fill="#3b82f6" opacity={0.45} />
        </g>
      )}
      {a.kind === 'djeca' && (
        <g transform={`translate(0, ${L / 2 - 34})`}>
          <rect x={-22} y={-22} width={44} height={44} rx={4} fill="#facc15" stroke="#111827" strokeWidth={3} />
          <circle cx={-8} cy={-8} r={5} fill="#111827" />
          <circle cx={8} cy={-6} r={4} fill="#111827" />
          <path d="M-8,-3 L-8,10 M8,-2 L8,10 M-14,2 L14,2" stroke="#111827" strokeWidth={4} strokeLinecap="round" />
        </g>
      )}
      {a.model && <ModelDetails model={a.model} L={L} Wd={Wd} braking={braking} />}
      {/* prednja i stražnja svjetla */}
      <rect x={-Wd / 2 + 6} y={-L / 2 + 2} width={16} height={6} rx={3} fill="#fef9c3" />
      <rect x={Wd / 2 - 22} y={-L / 2 + 2} width={16} height={6} rx={3} fill="#fef9c3" />
      <rect x={-Wd / 2 + 6} y={L / 2 - 8} width={16} height={6} rx={3} fill={braking ? '#ff1f1f' : '#7f1d1d'} />
      <rect x={Wd / 2 - 22} y={L / 2 - 8} width={16} height={6} rx={3} fill={braking ? '#ff1f1f' : '#7f1d1d'} />
      {braking && (
        <>
          <circle cx={-Wd / 2 + 14} cy={L / 2 - 3} r={16} fill="#ef4444" opacity={0.35} />
          <circle cx={Wd / 2 - 14} cy={L / 2 - 3} r={16} fill="#ef4444" opacity={0.35} />
        </>
      )}
      {blinkOn &&
        lit.map(([cx, cy], i) => (
          <g key={i}>
            <circle cx={cx} cy={cy} r={22} fill="#fb923c" opacity={0.35} />
            <circle cx={cx} cy={cy} r={9} fill="#fdba74" stroke="#fff7ed" strokeWidth={2} />
          </g>
        ))}
    </g>
  );
};

/** Prepoznatljivi detalji (bez logotipa): BMW – dvodijelna maska i okrugla svjetla; Audi – velika maska i LED trake. */
const ModelDetails: React.FC<{ model: 'audi' | 'bmw'; L: number; Wd: number; braking: boolean }> = ({ model, L, Wd, braking }) => {
  const top = -L / 2;
  const bot = L / 2;
  const tail = braking ? '#ff1f1f' : '#991b1b';
  if (model === 'bmw')
    return (
      <g>
        {/* dvodijelna maska */}
        <rect x={-15} y={top - 1} width={13} height={10} rx={4} fill="#111827" stroke="#9ca3af" strokeWidth={1.6} />
        <rect x={2} y={top - 1} width={13} height={10} rx={4} fill="#111827" stroke="#9ca3af" strokeWidth={1.6} />
        {/* dvostruka okrugla svjetla */}
        {[-1, 1].map((k) => (
          <g key={k}>
            <circle cx={k * (Wd / 2 - 11)} cy={top + 9} r={4.5} fill="#e0f2fe" stroke="#93c5fd" strokeWidth={1.5} />
            <circle cx={k * (Wd / 2 - 21)} cy={top + 9} r={4.5} fill="#e0f2fe" stroke="#93c5fd" strokeWidth={1.5} />
          </g>
        ))}
        {/* rebra na haubi */}
        <path d={`M-12,${top + 18} L-9,${top + 44} M12,${top + 18} L9,${top + 44}`} stroke="#000" strokeOpacity={0.18} strokeWidth={2} />
        {/* stražnja svjetla u obliku slova L */}
        <path d={`M${-Wd / 2 + 4},${bot - 18} L${-Wd / 2 + 4},${bot - 5} L${-Wd / 2 + 24},${bot - 5}`} stroke={tail} strokeWidth={5} fill="none" strokeLinejoin="round" />
        <path d={`M${Wd / 2 - 4},${bot - 18} L${Wd / 2 - 4},${bot - 5} L${Wd / 2 - 24},${bot - 5}`} stroke={tail} strokeWidth={5} fill="none" strokeLinejoin="round" />
      </g>
    );
  return (
    <g>
      {/* velika šesterokutna maska */}
      <polygon points={`-22,${top + 1} 22,${top + 1} 18,${top + 13} -18,${top + 13}`} fill="#111827" stroke="#6b7280" strokeWidth={1.6} />
      {/* LED trake prednjih svjetala */}
      <path d={`M${-Wd / 2 + 4},${top + 12} L${-Wd / 2 + 16},${top + 5} M${Wd / 2 - 4},${top + 12} L${Wd / 2 - 16},${top + 5}`} stroke="#f8fafc" strokeWidth={4} strokeLinecap="round" />
      {/* stražnja svjetlosna traka preko cijele širine */}
      <rect x={-Wd / 2 + 5} y={bot - 7} width={Wd - 10} height={4} rx={2} fill={tail} />
    </g>
  );
};

/** Titl govora (riječ po riječ, trenutna rečenica). */
const Subtitle: React.FC<{ a: PratiProps['audio'][number]; t: number }> = ({ a, t }) => {
  const lt = t - a.start;
  if (lt < 0 || lt > a.duration + 0.4) return null;
  // podijeli na rečenice
  const sentences: { words: typeof a.words }[] = [];
  let cur: typeof a.words = [];
  for (const w of a.words) {
    cur.push(w);
    if (/[.!?]$/.test(w.text) || cur.length >= 6) {
      sentences.push({ words: cur });
      cur = [];
    }
  }
  if (cur.length) sentences.push({ words: cur });
  const s = sentences.find((x) => lt < x.words.at(-1)!.end + 0.15) ?? sentences.at(-1);
  if (!s) return null;
  const text = s.words.map((w) => w.text).join(' ');
  const width = Math.min(1000, text.length * 27 + 80);
  return (
    <g transform={`translate(${W / 2}, 1640)`}>
      <rect x={-width / 2} y={-52} width={width} height={92} rx={22} fill="#081a33" opacity={0.85} />
      <text y={12} fontSize={46} fontWeight={700} fill="#fff" textAnchor="middle">
        {s.words.map((w, i) => (
          <tspan key={i} fill={lt >= w.start ? '#fff' : '#94a3b8'}>
            {w.text + (i < s.words.length - 1 ? ' ' : '')}
          </tspan>
        ))}
      </text>
    </g>
  );
};

const EndCard: React.FC<{ p: PratiProps; t: number; pop: (start: number) => number }> = ({ p, t, pop }) => {
  const e = p.endStart;
  const fade = Math.min(1, (t - e) / 0.35);
  const cta = p.audio.find((a) => a.key === 'cta');
  return (
    <g>
      <rect width={W} height={H} fill="#081a33" opacity={0.93 * fade} />
      <g opacity={fade}>
        <text x={W / 2} y={720} fontSize={94} fontWeight={800} fill="#fff" textAnchor="middle" fontStyle="italic" transform={`translate(${W / 2} 720) scale(${pop(e + 0.1)}) translate(${-W / 2} -720)`}>
          {p.ctaTitle}
        </text>
        {p.choices.map((c, i) => {
          const bw = 168;
          const gap = 22;
          const x = W / 2 - (p.choices.length * bw + (p.choices.length - 1) * gap) / 2 + i * (bw + gap) + bw / 2;
          const k = pop(e + 0.35 + i * 0.12);
          return (
            <g key={c} transform={`translate(${x}, 900) scale(${k})`}>
              <rect x={-bw / 2} y={-80} width={bw} height={160} rx={26} fill="#11396b" stroke={C.light} strokeWidth={6} />
              <text y={30} fontSize={86} fontWeight={800} fill="#fff" textAnchor="middle">
                {c}
              </text>
            </g>
          );
        })}
        <g transform={`translate(${W / 2}, 1130) rotate(-2.5) scale(${pop(e + 1.0)})`}>
          <rect x={-480} y={-58} width={960} height={110} rx={18} fill={C.light} />
          <text y={20} fontSize={54} fontWeight={800} fill={C.dark} textAnchor="middle">
            {p.ctaButton}
          </text>
        </g>
      </g>
      {cta && <Subtitle a={cta} t={t} />}
    </g>
  );
};
