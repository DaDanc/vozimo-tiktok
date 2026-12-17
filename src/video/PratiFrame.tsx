/**
 * Crtanje jednog kadra formata „Prati bijeli auto“ – čisti React (bez Remotiona), da se može pregledati i bez rendera.
 * `t` = vrijeme u sekundama, `pop(start)` = 0→1 animacija pojavljivanja (Remotion spring ili jednostavna krivulja).
 */
import { actorAt, blinkAt, cameraAngle, frameToWorld, lightAt, worldAt } from './prati-motion';
import type { Actor, Feature, Frame, PratiAudio, PratiProps } from './prati-types';
import { H, HERO_Y, LANE_W, ROAD_C, ROAD_L, ROAD_R, W, WALK_W } from './prati-types';

export const C = { bg: '#0b1a2e', block: ['#13294a', '#173257', '#112440'], roof: '#1d3d66', walk: '#b9c3d0', curb: '#e2e8f0', road: '#2a313d', light: '#7dd3fc', dark: '#0f2a4a' };
/** povećanje svijeta oko bijelog auta */
const Z = 1.5;
const hash = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/** vozimo.eu logo (ikona + tekst, kao na bannerima profila). */
export const Logo: React.FC<{ y: number; logoFont: string }> = ({ y, logoFont }) => (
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
  const tc = Math.min(t, p.endStart);
  const hw = worldAt(hero, tc, p.frames);
  // kamera prati smjer ceste po kojoj auto vozi (izglađeno kroz vrijeme), auto je uvijek okrenut prema gore
  const camAng = cameraAngle(hero, tc);
  const near = (wx: number, wy: number, r = 2300) => Math.hypot(wx - hw.x, wy - hw.y) < r;
  const fw = (f: Feature) => p.frames[f.frame ?? 0]!;
  const fs = (f: Feature) => ('s' in f ? f.s : 's0' in f ? (f.s0 + f.s1) / 2 : 0);
  const featNear = (f: Feature) => {
    const [x, y] = frameToWorld(fw(f), ROAD_C, fs(f));
    return near(x, y, f.type === 'parking' ? 3000 : 2300);
  };
  const roads = p.features.filter((f): f is Extract<Feature, { type: 'road' }> & { frame?: number } => f.type === 'road');
  const endT = t - p.endStart;
  const hookOn = p.audio.find((a) => a.key === 'hook');
  const glow = t < 3 ? 0.5 + 0.5 * Math.sin(t * 6) : 0;

  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ fontFamily: font }}>
      <WorldDefs />
      <rect width={W} height={H} fill={C.bg} />
      <g transform={`translate(${W / 2} ${HERO_Y}) scale(${Z}) rotate(${-camAng}) translate(${-hw.x} ${hw.y})`}>
        <rect x={hw.x - 3000} y={-hw.y - 3000} width={6000} height={6000} fill="#24452f" />
        <City p={p} hx={hw.x} hy={hw.y} />
        {/* nogostupi */}
        {roads.map((r, i) => (
          <InFrame key={`w${i}`} f={fw(r)}>
            <rect x={ROAD_L - WALK_W} y={-r.s1} width={WALK_W * 2 + ROAD_R - ROAD_L} height={r.s1 - r.s0} fill="url(#tiles)" />
          </InFrame>
        ))}
        {p.features.filter((f) => f.type === 'roundabout').map((f, i) => (
          <InFrame key={`rw${i}`} f={fw(f)}>
            <circle cx={ROAD_C} cy={-fs(f)} r={(f as { r: number }).r + 115} fill="url(#tiles)" />
          </InFrame>
        ))}
        {/* kolnici */}
        {roads.map((r, i) => (
          <InFrame key={`r${i}`} f={fw(r)}>
            <RoadBody s0={r.s0} s1={r.s1} />
          </InFrame>
        ))}
        {p.features.filter((f) => f.type === 'busbay' && featNear(f)).map((f, i) => {
          const b = f as Extract<Feature, { type: 'busbay' }>;
          const x2 = ROAD_R + 112;
          return (
            <InFrame key={`bay${i}`} f={fw(f)}>
              <polygon points={`${ROAD_R},${-b.s0} ${x2},${-(b.s0 + 90)} ${x2},${-(b.s1 - 90)} ${ROAD_R},${-b.s1}`} fill={C.road} />
            </InFrame>
          );
        })}
        {p.features.filter((f) => f.type === 'junction').map((f, i) => (
          <InFrame key={`j${i}`} f={fw(f)}>
            <rect x={ROAD_L - 10} y={-fs(f) - 152} width={ROAD_R - ROAD_L + 20} height={304} fill={C.road} />
            <rect x={ROAD_L - 10} y={-fs(f) - 152} width={ROAD_R - ROAD_L + 20} height={304} fill="url(#asphalt)" />
          </InFrame>
        ))}
        {p.features.filter((f) => f.type === 'roundabout').map((f, i) => (
          <InFrame key={`rb${i}`} f={fw(f)}>
            <Roundabout cy={-fs(f)} r={(f as { r: number }).r} lanes={(f as { lanes?: number }).lanes} />
          </InFrame>
        ))}
        {p.features.filter((f) => f.type === 'parking' && featNear(f)).map((f, i) => (
          <InFrame key={`pk${i}`} f={fw(f)}>
            <Parking f={f as Extract<Feature, { type: 'parking' }>} />
          </InFrame>
        ))}
        {p.features.filter((f) => !['road', 'junction', 'roundabout', 'parking', 'busbay'].includes(f.type) && featNear(f)).map((f, i) => (
          <InFrame key={`f${i}`} f={fw(f)}>
            <FeatureEl f={f} t={t} Y={(v) => -v} visible={() => true} font={font} />
          </InFrame>
        ))}
        {p.features.filter((f) => f.type === 'busbay' && featNear(f)).map((f, i) => (
          <InFrame key={`bs${i}`} f={fw(f)}>
            <FeatureEl f={f} t={t} Y={(v) => -v} visible={() => true} font={font} />
          </InFrame>
        ))}
        {p.actors
          .filter((a) => !a.hero)
          .sort((a, b) => (a.kind === 'pjesak' ? -1 : 0) - (b.kind === 'pjesak' ? -1 : 0))
          .map((a) => (
            <ActorEl key={a.id} a={a} t={t} frames={p.frames} near={near} />
          ))}
        {glow > 0 && <ellipse cx={hw.x} cy={-hw.y} rx={70} ry={110} transform={`rotate(${hw.heading} ${hw.x} ${-hw.y})`} fill="none" stroke="#fde047" strokeWidth={6} opacity={0.35 + 0.5 * glow} />}
        {(p.flashes ?? []).some((f) => t >= f && t < f + 0.16) && (
          <g transform={`translate(${hw.x} ${-hw.y}) rotate(${hw.heading})`}>
            {[-26, 26].map((dx) => (
              <polygon key={dx} points={`${dx - 10},-75 ${dx + 10},-75 ${dx * 2.2 + 70},-430 ${dx * 2.2 - 70},-430`} fill="url(#beam)" />
            ))}
          </g>
        )}
        <ActorEl a={hero} t={t} frames={p.frames} near={near} />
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
      {p.episode && (
        <text x={W - 40} y={420} fontSize={34} fontWeight={700} fill="#fff" opacity={0.7} textAnchor="end">
          {p.episode}
        </text>
      )}
      {hookOn && <Subtitle a={hookOn} t={t} />}
      {endT > 0 && <EndCard p={p} t={t} pop={pop} />}
    </svg>
  );
};

/** Zajednički SVG gradijenti, uzorci i filteri (asfalt, pločnik, sjene, stakla...). */
export const WorldDefs: React.FC = () => (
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
 <linearGradient id="beam" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#fffbe6" stopOpacity={0.95} />
          <stop offset="1" stopColor="#fffbe6" stopOpacity={0} />
        </linearGradient>
        <filter id="blur8" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
        <filter id="sh" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#000" floodOpacity="0.45" />
        </filter>
      </defs>
);

/** Lokalne koordinate okvira (x, -s) → svijet. */
export const InFrame: React.FC<{ f: Frame; children: React.ReactNode }> = ({ f, children }) => (
  <g transform={`translate(${f.ox} ${-f.oy}) rotate(${f.a}) translate(${-ROAD_C} ${f.s0})`}>{children}</g>
);

/** Kolnik dijela ceste [s0, s1]: asfalt, tragovi kotača, rubnjaci, rubne i središnja crta. */
export const RoadBody: React.FC<{ s0: number; s1: number }> = ({ s0, s1 }) => {
  const y = -s1;
  const hh = s1 - s0;
  return (
    <g>
      <rect x={ROAD_L} y={y} width={ROAD_R - ROAD_L} height={hh} fill={C.road} />
      <rect x={ROAD_L} y={y} width={ROAD_R - ROAD_L} height={hh} fill="url(#asphalt)" />
      {[ROAD_C + 38, ROAD_C + LANE_W - 38, ROAD_C - 38, ROAD_C - LANE_W + 38].map((x) => (
        <rect key={x} x={x - 14} y={y} width={28} height={hh} fill="#000" opacity={0.08} />
      ))}
      <rect x={ROAD_L} y={y} width={10} height={hh} fill="#000" opacity={0.25} />
      <rect x={ROAD_R - 10} y={y} width={10} height={hh} fill="#000" opacity={0.25} />
      <line x1={ROAD_L - 5} y1={y} x2={ROAD_L - 5} y2={-s0} stroke={C.curb} strokeWidth={10} />
      <line x1={ROAD_R + 5} y1={y} x2={ROAD_R + 5} y2={-s0} stroke={C.curb} strokeWidth={10} />
      <line x1={ROAD_L + 18} y1={y} x2={ROAD_L + 18} y2={-s0} stroke="#e5e7eb" strokeWidth={5} opacity={0.8} />
      <line x1={ROAD_R - 18} y1={y} x2={ROAD_R - 18} y2={-s0} stroke="#e5e7eb" strokeWidth={5} opacity={0.8} />
      <line x1={ROAD_C} y1={-s0} x2={ROAD_C} y2={y} stroke="#f8fafc" strokeWidth={9} strokeDasharray="70 55" />
    </g>
  );
};

export const Roundabout: React.FC<{ cy: number; r: number; lanes?: number }> = ({ cy, r, lanes }) => (
  <g>
    <circle cx={ROAD_C} cy={cy} r={r} fill={C.road} />
    <circle cx={ROAD_C} cy={cy} r={r} fill="url(#asphalt)" />
    <circle cx={ROAD_C} cy={cy} r={r - 18} fill="none" stroke="#e5e7eb" strokeWidth={5} opacity={0.7} />
    {lanes === 2 && <circle cx={ROAD_C} cy={cy} r={(r + 170) / 2} fill="none" stroke="#f8fafc" strokeWidth={8} strokeDasharray="60 46" />}
    <circle cx={ROAD_C} cy={cy} r={lanes === 2 ? 178 : 158} fill="#e2e8f0" />
    <circle cx={ROAD_C} cy={cy} r={lanes === 2 ? 168 : 148} fill="#2f6b40" />
    <circle cx={ROAD_C} cy={cy} r={110} fill="url(#tree)" opacity={0.85} />
    <circle cx={ROAD_C - 40} cy={cy - 30} r={34} fill="url(#tree)" />
    <circle cx={ROAD_C + 45} cy={cy + 25} r={40} fill="url(#tree)" />
  </g>
);

/** Parkiralište: asfalt, crte mjesta, mjesto za osobe s invaliditetom (plavo). */
const Parking: React.FC<{ f: Extract<Feature, { type: 'parking' }> }> = ({ f }) => {
  const D = 235;
  return (
    <g>
      <rect x={f.x0 - 12} y={-f.s1 - 12} width={f.x1 - f.x0 + 24} height={f.s1 - f.s0 + 12} fill={C.curb} />
      <rect x={f.x0} y={-f.s1} width={f.x1 - f.x0} height={f.s1 - f.s0} fill={C.road} />
      <rect x={f.x0} y={-f.s1} width={f.x1 - f.x0} height={f.s1 - f.s0} fill="url(#asphalt)" />
      {f.spaces.map((sp, i) => {
        const x0 = sp.side === 1 ? ROAD_R : ROAD_L - D;
        const y0 = -(sp.s + 62.5);
        return (
          <g key={i}>
            {sp.invalid && (
              <>
                <rect x={x0} y={y0} width={D} height={125} fill="#1d4ed8" opacity={0.85} />
                <g transform={`translate(${x0 + D / 2}, ${y0 + 62}) rotate(${sp.side * 90})`} fill="#fff" stroke="#fff">
                  <circle cx={-4} cy={-26} r={8} stroke="none" />
                  <path d="M-4,-14 L-4,10 L14,10 L22,30" fill="none" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M-4,-2 L12,-2" fill="none" strokeWidth={7} strokeLinecap="round" />
                  <path d="M-14,4 A22,22 0 1,0 18,24" fill="none" strokeWidth={6} />
                </g>
              </>
            )}
            <line x1={x0} y1={y0} x2={x0 + D} y2={y0} stroke="#f8fafc" strokeWidth={6} />
            <line x1={x0} y1={y0 + 125} x2={x0 + D} y2={y0 + 125} stroke="#f8fafc" strokeWidth={6} />
          </g>
        );
      })}
    </g>
  );
};

/** Zgrade i drveće na mreži u svijetu, samo gdje nema ceste, kružnog toka ni parkirališta. */
export const City: React.FC<{ p: Pick<PratiProps, "features" | "frames">; hx: number; hy: number }> = ({ p, hx, hy }) => {
  const rects: [number, number, number, number][] = [];
  const circles: [number, number, number][] = [];
  for (const f of p.features) {
    const fr = p.frames[f.frame ?? 0]!;
    const box = (x0: number, x1: number, s0: number, s1: number) => {
      const pts = [frameToWorld(fr, x0, s0), frameToWorld(fr, x1, s0), frameToWorld(fr, x0, s1), frameToWorld(fr, x1, s1)];
      rects.push([Math.min(...pts.map((q) => q[0])), Math.min(...pts.map((q) => q[1])), Math.max(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[1]))]);
    };
    if (f.type === 'road') box(ROAD_L - WALK_W - 30, ROAD_R + WALK_W + 30, f.s0, f.s1);
    if (f.type === 'busbay') box(ROAD_R, ROAD_R + 150, f.s0, f.s1);
    if (f.type === 'parking') box(f.x0 - 40, f.x1 + 40, f.s0 - 40, f.s1 + 40);
    if (f.type === 'roundabout') {
      const [x, y] = frameToWorld(fr, ROAD_C, f.s);
      circles.push([x, y, f.r + 160]);
    }
  }
  const step = 380;
  const els: React.ReactNode[] = [];
  const i0 = Math.floor((hx - 1900) / step);
  const j0 = Math.floor((hy - 1900) / step);
  for (let i = i0; i < i0 + 11; i++)
    for (let j = j0; j < j0 + 11; j++) {
      const x0 = i * step + 30;
      const y0 = j * step + 30;
      const x1 = x0 + step - 60;
      const y1 = y0 + step - 60;
      const hit =
        rects.some(([a, b, c, d]) => x1 > a && x0 < c && y1 > b && y0 < d) ||
        circles.some(([cx, cy, r]) => Math.hypot(Math.max(x0, Math.min(cx, x1)) - cx, Math.max(y0, Math.min(cy, y1)) - cy) < r);
      const r = hash(i * 7919 + j * 104729);
      if (hit) {
        // uz cestu ostaje travnjak – možda drvo
        continue;
      }
      const sy0 = -y1;
      els.push(<rect key={`s${i},${j}`} x={x0 + 16} y={sy0 + 22} width={x1 - x0} height={y1 - y0} fill="#000" opacity={0.35} filter="url(#blur8)" />);
      els.push(<rect key={`b${i},${j}`} x={x0} y={sy0} width={x1 - x0} height={y1 - y0} rx={6} fill={C.block[Math.floor(r * 3)]} />);
      els.push(<rect key={`r${i},${j}`} x={x0 + 14} y={sy0 + 14} width={x1 - x0 - 28} height={y1 - y0 - 28} rx={4} fill="url(#roof)" />);
      for (let u = 0; u < 2; u++)
        els.push(<rect key={`ac${i},${j},${u}`} x={x0 + 50 + u * 90} y={sy0 + 50 + hash(i + j * 3 + u) * 150} width={44} height={34} rx={4} fill="#94a3b8" stroke="#475569" strokeWidth={3} />);
      if (r > 0.55) {
        const tx = x0 - 15;
        const ty = sy0 + 60 + r * 200;
        els.push(<circle key={`ts${i},${j}`} cx={tx + 10} cy={ty + 12} r={40} fill="#000" opacity={0.35} filter="url(#blur8)" />);
        els.push(<circle key={`t${i},${j}`} cx={tx} cy={ty} r={36} fill="url(#tree)" />);
      }
    }
  // drveće uz ceste (na travi između ceste i zgrada)
  for (const f of p.features) {
    if (f.type !== 'road') continue;
    const fr = p.frames[f.frame ?? 0]!;
    for (let sv = Math.ceil(f.s0 / 260) * 260; sv < f.s1; sv += 260)
      for (const side of [-1, 1]) {
        if (hash(sv * 0.37 + side * 11 + (f.frame ?? 0) * 3.1) < 0.45) continue;
        const [x, y] = frameToWorld(fr, ROAD_C + side * (ROAD_R - ROAD_C + WALK_W + 26), sv);
        if (Math.hypot(x - hx, y - hy) > 2000) continue;
        if (rects.some(([a, b, c, d]) => x > a + 1 && x < c - 1 && y > b + 1 && y < d - 1 && !(c - a > 400 && d - b > 400 && false))) {
          // na drugoj cesti – preskoči
          const onOther = p.features.some((g) => g !== f && g.type === 'road' && (() => {
            const gf = p.frames[g.frame ?? 0]!;
            const pts = [frameToWorld(gf, ROAD_L - WALK_W, g.s0), frameToWorld(gf, ROAD_R + WALK_W, g.s1)];
            return x > Math.min(pts[0]![0], pts[1]![0]) && x < Math.max(pts[0]![0], pts[1]![0]) && y > Math.min(pts[0]![1], pts[1]![1]) && y < Math.max(pts[0]![1], pts[1]![1]);
          })());
          if (onOther) continue;
        }
        els.push(<circle key={`rt${f.frame}${sv}${side}`} cx={x + 10} cy={-y + 12} r={40} fill="#000" opacity={0.35} filter="url(#blur8)" />);
        els.push(<circle key={`rtt${f.frame}${sv}${side}`} cx={x} cy={-y} r={36} fill="url(#tree)" />);
      }
  }
  return <g>{els}</g>;
};

export const FeatureEl: React.FC<{ f: Feature; t: number; Y: (s: number) => number; visible: (a: number, b?: number) => boolean; font: string }> = ({ f, t, Y, visible }) => {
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
    return <line x1={ROAD_C + 6} y1={Y(f.s)} x2={ROAD_R - 6} y2={Y(f.s)} stroke="#f8fafc" strokeWidth={f.dashed ? 12 : 16} strokeDasharray={f.dashed ? '24 16' : undefined} />;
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
  if (f.type === 'sign') {
    const x = ROAD_R + 62;
    const y = Y(f.s);
    if (f.code === 'B02')
      return (
        <g transform={`translate(${x}, ${y})`} filter="url(#sh)">
          <polygon points="-14,-34 14,-34 34,-14 34,14 14,34 -14,34 -34,14 -34,-14" fill="#dc2626" stroke="#fff" strokeWidth={4} />
          <text y={9} fontSize={22} fontWeight={800} fill="#fff" textAnchor="middle">
            STOP
          </text>
        </g>
      );
    if (f.code === 'B01')
      return (
        <g transform={`translate(${x}, ${y})`} filter="url(#sh)">
          <polygon points="-36,-26 36,-26 0,34" fill="#fff" stroke="#dc2626" strokeWidth={8} strokeLinejoin="round" />
        </g>
      );
    return <Sign x={x} y={y} kind="ped" />;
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

export const ActorEl: React.FC<{ a: Actor; t: number; frames: Frame[]; near: (x: number, y: number, r?: number) => boolean }> = ({ a, t, frames, near }) => {
  if ((a.visibleFrom !== undefined && t < a.visibleFrom) || (a.visibleTo !== undefined && t > a.visibleTo)) return null;
  const st = actorAt(a, t);
  const w = worldAt(a, t, frames);
  if (!near(w.x, w.y, 1900)) return null;
  const reversing = !!a.rev?.some(([p, q]) => st.s > p + 0.01 && st.s <= q) && Math.abs(st.v) > 1;
  const { len: L, wid: Wd } = a;
  if (a.kind === 'pjesak') {
    const phase = Math.sin(t * 10) * (st.v !== 0 || actorAt(a, t + 0.05).x !== st.x ? 6 : 0);
    return (
      <g transform={`translate(${w.x}, ${-w.y}) rotate(${w.heading})`} filter="url(#sh)">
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
      <g transform={`translate(${w.x}, ${-w.y}) rotate(${w.heading})`}>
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
    <g transform={`translate(${w.x}, ${-w.y}) rotate(${w.heading})`}>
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
      {reversing && <circle cx={0} cy={L / 2 + 6} r={26} fill="#fff" opacity={0.3} />}
      <rect x={-Wd / 2 + 6} y={L / 2 - 8} width={16} height={6} rx={3} fill={reversing ? '#ffffff' : braking ? '#ff1f1f' : '#7f1d1d'} />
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
export const Subtitle: React.FC<{ a: PratiAudio; t: number }> = ({ a, t }) => {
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

/** Mali potpis na kraju videa (ispod poziva na komentar). */
export const AppTag: React.FC<{ y: number }> = ({ y }) => (
  <text x={W / 2} y={y} fontSize={34} fontWeight={700} fill="#fff" opacity={0.75} textAnchor="middle">
    Vozimo - aplikacija za autoškole
  </text>
);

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
          const rows = p.choices.length > 6 ? 2 : 1;
          const perRow = Math.ceil(p.choices.length / rows);
          const row = Math.floor(i / perRow);
          const inRow = row === rows - 1 ? p.choices.length - perRow * (rows - 1) : perRow;
          const col = i - row * perRow;
          const bw = rows > 1 ? 136 : 168;
          const bh = rows > 1 ? 128 : 160;
          const gap = 18;
          const x = W / 2 - (inRow * bw + (inRow - 1) * gap) / 2 + col * (bw + gap) + bw / 2;
          const y = rows > 1 ? 860 + row * (bh + 22) : 900;
          const k = pop(e + 0.35 + i * 0.07);
          return (
            <g key={c} transform={`translate(${x}, ${y}) scale(${k})`}>
              <rect x={-bw / 2} y={-bh / 2} width={bw} height={bh} rx={24} fill="#11396b" stroke={C.light} strokeWidth={6} />
              <text y={bh * 0.19} fontSize={rows > 1 ? 70 : 86} fontWeight={800} fill="#fff" textAnchor="middle">
                {c}
              </text>
            </g>
          );
        })}
        <g transform={`translate(${W / 2}, ${p.choices.length > 6 ? 1200 : 1130}) rotate(-2.5) scale(${pop(e + 1.0)})`}>
          <rect x={-480} y={-58} width={960} height={110} rx={18} fill={C.light} />
          <text y={20} fontSize={54} fontWeight={800} fill={C.dark} textAnchor="middle">
            {p.ctaButton}
          </text>
        </g>
        <AppTag y={p.choices.length > 6 ? 1300 : 1230} />
      </g>
      {cta && <Subtitle a={cta} t={t} />}
    </g>
  );
};
