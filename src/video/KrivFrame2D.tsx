/** „Tko je kriv?“ – 2D prikaz odozgo (čisti React, bez Remotiona). */
import type { Arrow, Badge, Cam2D, KrivProps } from './kriv-types';
import { ActorEl, C, City, FeatureEl, InFrame, Logo, RoadBody, Roundabout, Subtitle, WorldDefs } from './PratiFrame';
import { worldAt } from './prati-motion';
import type { Feature, Pt } from './prati-types';
import { H, ROAD_C, ROAD_L, ROAD_R, W, WALK_W } from './prati-types';
import { badgeColor, KrivOverlay, simTime } from './kriv-common';

function camAt(keys: Cam2D[], t: number): Cam2D {
  if (t <= keys[0]!.t) return keys[0]!;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]!;
    const b = keys[i]!;
    if (t <= b.t) {
      const u = (t - a.t) / (b.t - a.t || 1);
      return { t, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, zoom: a.zoom + (b.zoom - a.zoom) * u, rot: a.rot + (b.rot - a.rot) * u };
    }
  }
  return keys[keys.length - 1]!;
}

const CY = 1000; // središte kadra (y)

export const KrivFrame2D: React.FC<{ p: KrivProps; t: number; font: string; logoFont?: string; pop: (s: number) => number }> = ({ p, t, font, logoFont, pop }) => {
  const sim = simTime(p.timeMap, t);
  let cam = camAt(p.cam2d, t);
  // trzaj kamere pri sudaru
  const dc = t - p.crashAt;
  if (dc > 0 && dc < 0.5) {
    const k = (1 - dc / 0.5) * 14;
    cam = { ...cam, x: cam.x + Math.sin(t * 90) * k, y: cam.y + Math.cos(t * 77) * k };
  }
  const rot = cam.rot;
  const project = (wx: number, wy: number): Pt => {
    const x = wx - cam.x;
    const y = -(wy - cam.y);
    const r = (rot * Math.PI) / 180;
    return [W / 2 + cam.zoom * (x * Math.cos(r) - y * Math.sin(r)), CY + cam.zoom * (x * Math.sin(r) + y * Math.cos(r))];
  };
  const near = (x: number, y: number, r = 2600) => Math.hypot(x - cam.x, y - cam.y) < r / Math.min(1, cam.zoom);
  const fw = (f: Feature) => p.frames[f.frame ?? 0]!;
  const roads = p.features.filter((f): f is Extract<Feature, { type: 'road' }> & { frame?: number } => f.type === 'road');
  const rb = p.features.filter((f) => f.type === 'roundabout') as (Extract<Feature, { type: 'roundabout' }> & { frame?: number })[];
  const rewinding = t >= p.rewind[0] && t < p.rewind[1];
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ fontFamily: font }}>
      <WorldDefs />
      <defs>
        <marker id="headG" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3" markerHeight="3" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 Z" fill="#22c55e" />
        </marker>
        <marker id="headR" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3" markerHeight="3" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 Z" fill="#ef4444" />
        </marker>
      </defs>
      <rect width={W} height={H} fill={C.bg} />
      <g transform={`translate(${W / 2} ${CY}) scale(${cam.zoom}) rotate(${rot}) translate(${-cam.x} ${cam.y})`}>
        <rect x={cam.x - 4000} y={-cam.y - 4000} width={8000} height={8000} fill="#24452f" />
        <City p={p} hx={cam.x} hy={cam.y} />
        {roads.map((r, i) => (
          <InFrame key={`w${i}`} f={fw(r)}>
            <rect x={ROAD_L - WALK_W} y={-r.s1} width={WALK_W * 2 + ROAD_R - ROAD_L} height={r.s1 - r.s0} fill="url(#tiles)" />
          </InFrame>
        ))}
        {rb.map((f, i) => (
          <InFrame key={`rw${i}`} f={fw(f)}>
            <circle cx={ROAD_C} cy={-f.s} r={f.r + 115} fill="url(#tiles)" />
          </InFrame>
        ))}
        {roads.map((r, i) => (
          <InFrame key={`r${i}`} f={fw(r)}>
            <RoadBody s0={r.s0} s1={r.s1} />
          </InFrame>
        ))}
        {rb.map((f, i) => (
          <InFrame key={`rb${i}`} f={fw(f)}>
            <Roundabout cy={-f.s} r={f.r} lanes={f.lanes} />
          </InFrame>
        ))}
        {/* parkirna niša uz cestu (busbay bez znaka autobusa) */}
        {p.features.filter((f) => f.type === 'busbay').map((f, i) => {
          const b = f as Extract<Feature, { type: 'busbay' }>;
          const x2 = ROAD_R + 112;
          const lane = (f as { lane?: boolean }).lane;
          const lines: number[] = [];
          if (!lane) for (let y = b.s0 + 90; y <= b.s1 - 90; y += 170) lines.push(y);
          const dash: number[] = [];
          if (lane) for (let y = b.s0 + 90; y <= b.s1 - 140; y += 125) dash.push(y);
          return (
            <InFrame key={`bay${i}`} f={fw(f)}>
              <polygon points={`${ROAD_R},${-b.s0} ${x2},${-(b.s0 + 90)} ${x2},${-(b.s1 - 90)} ${ROAD_R},${-b.s1}`} fill={C.road} />
              {lines.map((y) => (
                <line key={y} x1={ROAD_R + 4} x2={x2} y1={-y} y2={-y} stroke="#f8fafc" strokeWidth={5} opacity={0.85} />
              ))}
              {lane && <rect x={ROAD_R - 12} y={-(b.s1 - 90)} width={24} height={b.s1 - 90 - (b.s0 + 90)} fill={C.road} />}
              {dash.map((y) => (
                <rect key={`d${y}`} x={ROAD_R - 4} y={-(y + 60)} width={8} height={60} fill="#f8fafc" />
              ))}
            </InFrame>
          );
        })}
        {p.features.filter((f) => f.type === 'junction').map((f, i) => (
          <InFrame key={`j${i}`} f={fw(f)}>
            <rect x={ROAD_L - 10} y={-(f as { s: number }).s - 152} width={ROAD_R - ROAD_L + 20} height={304} fill={C.road} />
            <rect x={ROAD_L - 10} y={-(f as { s: number }).s - 152} width={ROAD_R - ROAD_L + 20} height={304} fill="url(#asphalt)" />
          </InFrame>
        ))}
        {p.features.filter((f) => (f.type as string) === 'strelica').map((f, i) => {
          const cx = ROAD_R + 40 + 56;
          const cy = -(f as unknown as { s: number }).s + 40 + 42;
          return (
            <InFrame key={`st${i}`} f={fw(f)}>
              <rect x={cx - 24} y={cy - 24} width={48} height={48} rx={10} fill="#0b1220" />
              <circle cx={cx} cy={cy} r={17} fill="#22c55e" />
              <path d={`M${cx - 9},${cy} L${cx + 7},${cy} M${cx + 1},${cy - 7} L${cx + 8},${cy} L${cx + 1},${cy + 7}`} stroke="#052e16" strokeWidth={4} fill="none" strokeLinecap="round" />
            </InFrame>
          );
        })}
        {p.features.filter((f) => !['road', 'junction', 'roundabout', 'parking', 'busbay'].includes(f.type)).map((f, i) => (
          <InFrame key={`f${i}`} f={fw(f)}>
            <FeatureEl f={f} t={sim} Y={(v) => -v} visible={() => true} font={font} />
          </InFrame>
        ))}
        {p.arrows.map((a, i) => (
          <ArrowEl key={i} a={a} t={t} />
        ))}
        {p.actors.map((a) => (
          <ActorEl key={a.id} a={a} t={sim} frames={p.frames} near={near} />
        ))}
        {/* otvorena vrata parkiranog auta */}
        {p.features.filter((f) => (f.type as string) === 'vrata').map((f, i) => {
          const d = f as unknown as { hinge: Pt; len: number; t0: number; t1: number; ang: number; color: string };
          const k = Math.min(1, Math.max(0, (sim - d.t0) / (d.t1 - d.t0)));
          const a = (d.ang * k * Math.PI) / 180;
          const tip: Pt = [d.hinge[0] - d.len * Math.sin(a), d.hinge[1] - d.len * Math.cos(a)];
          return (
            <g key={`v${i}`}>
              <line x1={d.hinge[0]} y1={-d.hinge[1]} x2={tip[0]} y2={-tip[1]} stroke="#0f172a" strokeWidth={14} strokeLinecap="round" />
              <line x1={d.hinge[0]} y1={-d.hinge[1]} x2={tip[0]} y2={-tip[1]} stroke={d.color} strokeWidth={9} strokeLinecap="round" />
            </g>
          );
        })}
        {/* iskre pri sudaru */}
        {dc > 0 && dc < 0.9 && (() => {
          const X = p.badges[0]?.at ?? [0, 0];
          const cx = X[0];
          const cy = -X[1];
          const k = dc / 0.9;
          return (
            <g opacity={1 - k}>
              {Array.from({ length: 10 }, (_, i) => {
                const ang = (i / 10) * Math.PI * 2;
                return <line key={i} x1={cx} y1={cy} x2={cx + Math.cos(ang) * (30 + 90 * k)} y2={cy + Math.sin(ang) * (30 + 90 * k)} stroke="#fde047" strokeWidth={8} strokeLinecap="round" />;
              })}
              <circle cx={cx} cy={cy} r={40 + 60 * k} fill="#fff7ed" opacity={0.6} />
            </g>
          );
        })()}
      </g>
      {/* natpis marke ispod svakog auta (samo ime, bez logotipa) */}
      {p.actors.filter((a) => a.id === 'audi' || a.id === 'bmw').map((a) => {
        const w = worldAt(a, sim, p.frames);
        const [x, y] = project(w.x, w.y);
        const audi = a.id === 'audi';
        const label = audi ? 'AUDI' : 'BMW';
        const wd = label.length * 26 + 34;
        return (
          <g key={`n${a.id}`} transform={`translate(${x}, ${y + 112 * cam.zoom})`}>
            <rect x={-wd / 2} y={-24} width={wd} height={46} rx={23} fill={audi ? '#facc15' : '#f8fafc'} stroke="#0f172a" strokeWidth={3} filter="url(#sh)" />
            <text y={11} fontSize={32} fontWeight={800} fill="#0f172a" textAnchor="middle">
              {label}
            </text>
          </g>
        );
      })}
      {p.badges.map((b, i) => (
        <BadgeEl key={i} b={b} t={t} pop={pop} project={project} />
      ))}
      <KrivOverlay p={p} t={t} font={font} logoFont={logoFont} pop={pop} rewinding={rewinding} LogoEl={Logo} SubtitleEl={Subtitle} />
    </svg>
  );
};

/** Strelica po putanji koja se postupno iscrta. */
const ArrowEl: React.FC<{ a: Arrow; t: number }> = ({ a, t }) => {
  if (t < a.from || t > a.to) return null;
  const k = Math.min(1, (t - a.from) / 0.8);
  const n = Math.max(2, Math.ceil(a.pts.length * k));
  const pts = a.pts.slice(0, n);
  const d = pts.map((q, i) => `${i ? 'L' : 'M'}${q[0]},${-q[1]}`).join(' ');
  const col = a.color === 'green' ? '#22c55e' : '#ef4444';
  return (
    <g>
      <path d={d} fill="none" stroke="#000" strokeOpacity={0.35} strokeWidth={46} strokeLinecap="round" strokeLinejoin="round" />
      <path
        d={d}
        fill="none"
        stroke={col}
        strokeOpacity={0.85}
        strokeWidth={34}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={a.dashed ? '70 40' : undefined}
        markerEnd={`url(#head${a.color === 'green' ? 'G' : 'R'})`}
      />
    </g>
  );
};

const BadgeEl: React.FC<{ b: Badge; t: number; pop: (s: number) => number; project: (x: number, y: number) => Pt }> = ({ b, t, pop, project }) => {
  if (t < b.from || t > b.to) return null;
  const [x, y] = b.at ? project(b.at[0], b.at[1]) : [W / 2, 760];
  const big = b.text === '?';
  const fs = big ? 200 : 70;
  const w = big ? 220 : Math.max(220, b.text.length * 44 + 70);
  const { bg, fg } = badgeColor(b.color);
  return (
    <g transform={`translate(${x}, ${y - (b.at && !big ? 150 : 0)}) rotate(-3) scale(${pop(b.from)})`}>
      <rect x={-w / 2} y={-(fs * 0.8)} width={w} height={fs * 1.25} rx={22} fill={bg} filter="url(#sh)" />
      <text y={fs * 0.32} fontSize={fs} fontWeight={800} fill={fg} textAnchor="middle">
        {b.text}
      </text>
    </g>
  );
};
