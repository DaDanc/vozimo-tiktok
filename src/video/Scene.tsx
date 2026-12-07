import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { pointAt, sAt } from './motion';
import { SignGlyph } from './signs';
import type { Pt, VArm, VideoProps, VPed, VVehicle } from './types';

const VIEW = 145;
const LANE = 20;
const rad = (d: number) => (d * Math.PI) / 180;
const P = (r: number, deg: number): Pt => [r * Math.cos(rad(deg)), r * Math.sin(rad(deg))];
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
/** svijet (y gore) → SVG (y dolje) */
const S = (p: Pt): Pt => [p[0], -p[1]];

type SceneData = NonNullable<VideoProps['scene']>;

export const Scene: React.FC<{ scene: SceneData; size: number }> = ({ scene, size }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const isRb = scene.type === 'roundabout';
  const inner = isRb ? 100 : 46;

  return (
    <svg width={size} height={size} viewBox={`${-VIEW} ${-VIEW} ${VIEW * 2} ${VIEW * 2}`}>
      <defs>
        <radialGradient id="grass" cx="50%" cy="50%" r="75%">
          <stop offset="0%" stopColor="#e3eee6" />
          <stop offset="100%" stopColor="#cfe0d4" />
        </radialGradient>
        <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="1.2" stdDeviation="1.2" floodColor="#000" floodOpacity="0.35" />
        </filter>
      </defs>
      <rect x={-VIEW} y={-VIEW} width={VIEW * 2} height={VIEW * 2} fill="url(#grass)" />
      {/* nogostupi */}
      {scene.arms.map((a) => (
        <Road key={`sw${a.id}`} arm={a} half={LANE * 2 + 7} fill="#e6e9ee" />
      ))}
      {isRb && <circle r={108} fill="#e6e9ee" />}
      {!isRb && <circle r={(LANE * 2 + 7) * 1.42} fill="#e6e9ee" />}
      {/* kolnici */}
      {scene.arms.map((a) => (
        <Road key={`rd${a.id}`} arm={a} half={LANE * 2} fill="#3d4551" />
      ))}
      {isRb ? (
        <>
          <circle r={100} fill="#3d4551" />
          <circle r={50} fill="#9fc8a6" stroke="#f3f4f6" strokeWidth={3} />
          <circle r={36} fill="#8fbf97" />
        </>
      ) : (
        <circle r={LANE * 2 * 1.42} fill="#3d4551" />
      )}
      {scene.arms.map((a) => (
        <Markings key={`mk${a.id}`} arm={a} inner={inner} isRb={isRb} />
      ))}
      {scene.peds.map((p) => (
        <Pedestrian key={p.id} p={p} t={t} />
      ))}
      {scene.vehicles.map((v) => (
        <Vehicle key={v.id} v={v} t={t} />
      ))}
      {scene.arms.map((a) => (
        <SignPost key={`sg${a.id}`} arm={a} scene={scene} t={t} inner={inner} />
      ))}
      {scene.vehicles.map((v) => (
        <VehicleTag key={`tag${v.id}`} v={v} t={t} fps={fps} frame={frame} />
      ))}
      {scene.peds.map((p) => (
        <PedTag key={`ptag${p.id}`} p={p} t={t} fps={fps} frame={frame} />
      ))}
    </svg>
  );
};

const Road: React.FC<{ arm: VArm; half: number; fill: string }> = ({ arm, half, fill }) => {
  const pts = [add(P(0, arm.angle), P(half, arm.angle + 90)), add(P(400, arm.angle), P(half, arm.angle + 90)), add(P(400, arm.angle), P(half, arm.angle - 90)), add(P(0, arm.angle), P(half, arm.angle - 90))]
    .map((p) => S(p).join(','))
    .join(' ');
  return <polygon points={pts} fill={fill} />;
};

const Ln: React.FC<{ a: Pt; b: Pt; w: number; dash?: string; color?: string; op?: number }> = ({ a, b, w, dash, color = '#f8fafc', op = 1 }) => {
  const [x1, y1] = S(a);
  const [x2, y2] = S(b);
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={w} strokeDasharray={dash} opacity={op} />;
};

const Markings: React.FC<{ arm: VArm; inner: number; isRb: boolean }> = ({ arm, inner, isRb }) => {
  const els: React.ReactNode[] = [];
  const side = arm.sign === 'B01' || arm.sign === 'B02';
  // središnja crta: puna uz raskrižje, dalje isprekidana
  els.push(<Ln key="c1" a={P(inner + 2, arm.angle)} b={P(inner + 46, arm.angle)} w={2.2} />);
  els.push(<Ln key="c2" a={P(inner + 46, arm.angle)} b={P(400, arm.angle)} w={2.2} dash="10 8" />);
  // rubne crte
  for (const s of [1, -1])
    els.push(<Ln key={`e${s}`} a={add(P(inner + 2, arm.angle), P(LANE * 2 - 2.5, arm.angle + 90 * s))} b={add(P(400, arm.angle), P(LANE * 2 - 2.5, arm.angle + 90 * s))} w={1.4} op={0.85} />);
  let stopR = inner + 4;
  if (arm.crosswalk) {
    for (let k = -LANE * 2 + 4; k < LANE * 2 - 2; k += 7.5)
      els.push(<Ln key={`z${k}`} a={add(P(inner + 4, arm.angle), P(k, arm.angle + 90))} b={add(P(inner + 22, arm.angle), P(k, arm.angle + 90))} w={4.2} />);
    stopR = inner + 26;
  }
  if (arm.bikeLane) {
    els.push(<Ln key="bk" a={add(P(inner, arm.angle), P(LANE * 2 - 5, arm.angle + 90))} b={add(P(400, arm.angle), P(LANE * 2 - 5, arm.angle + 90))} w={8} color="#d94b5f" op={0.85} />);
    els.push(<Ln key="bk2" a={add(P(inner, arm.angle), P(LANE * 2 - 9.5, arm.angle + 90))} b={add(P(400, arm.angle), P(LANE * 2 - 9.5, arm.angle + 90))} w={0.9} />);
  }
  if (arm.tramTrack) {
    for (const s of [1, -1])
      for (const o of [-4, 4])
        els.push(<Ln key={`t${s}${o}`} a={add(P(0, arm.angle), P(12 + o, arm.angle + 90 * s))} b={add(P(400, arm.angle), P(12 + o, arm.angle + 90 * s))} w={1.3} color="#1f2937" />);
  }
  if ((side || arm.light) && !isRb) {
    const b01 = arm.sign === 'B01' && !(arm.light && arm.light !== 'yellow_flashing');
    els.push(
      <Ln key="stop" a={add(P(stopR, arm.angle), P(1, arm.angle + 90))} b={add(P(stopR, arm.angle), P(LANE * 2 - 1, arm.angle + 90))} w={arm.sign === 'B02' ? 4.5 : 3.2} dash={b01 ? '4.5 3.5' : undefined} />,
    );
  }
  if (isRb) {
    els.push(<Ln key="yl" a={add(P(inner + 2, arm.angle), P(1, arm.angle + 90))} b={add(P(inner + 2, arm.angle), P(LANE * 2 - 1, arm.angle + 90))} w={3} dash="4.5 3.5" />);
  }
  return <g>{els}</g>;
};

const SignPost: React.FC<{ arm: VArm; scene: SceneData; t: number; inner: number }> = ({ arm, scene, t, inner }) => {
  const stopR = arm.crosswalk ? inner + 26 : inner + 4;
  const pos = S(add(P(stopR + 30, arm.angle), P(LANE * 2 + 20, arm.angle + 90)));
  const items: React.ReactNode[] = [];
  let y = 0;
  if (arm.light) {
    const blink = Math.floor(t * 2) % 2 === 0;
    const on = (c: string) =>
      arm.light === 'red' ? c === 'r' : arm.light === 'green' ? c === 'g' : c === 'y' && blink;
    items.push(
      <g key="l" transform={`translate(0, ${y})`} filter="url(#shadow)">
        <rect x={-8} y={-22} width={16} height={44} rx={4} fill="#111827" />
        <circle cy={-13} r={5.2} fill={on('r') ? '#ef4444' : '#3b1d1d'} />
        <circle cy={0} r={5.2} fill={on('y') ? '#facc15' : '#3b351d'} />
        <circle cy={13} r={5.2} fill={on('g') ? '#22c55e' : '#1d3b25'} />
      </g>,
    );
    y += 36;
  }
  if (arm.sign !== 'none') {
    items.push(
      <g key="s" transform={`translate(0, ${y})`} filter="url(#shadow)">
        <SignGlyph code={arm.sign} r={13} svgSigns={scene.svgSigns} />
      </g>,
    );
    y += 26;
    if (scene.mainRoad)
      items.push(
        <g key="p" transform={`translate(0, ${y})`}>
          <SignGlyph code="E14" r={10} svgSigns={[]} mainRoad={scene.mainRoad} arms={scene.arms} />
        </g>,
      );
  }
  if (!items.length) return null;
  return <g transform={`translate(${pos[0]}, ${pos[1]})`}>{items}</g>;
};

const Vehicle: React.FC<{ v: VVehicle; t: number }> = ({ v, t }) => {
  const s = sAt(v, t);
  const { p, heading } = pointAt(v.path, v.cum, s);
  const [x, y] = S(p);
  if (Math.abs(x) > VIEW + 60 || Math.abs(y) > VIEW + 60) return null;
  const blink = Math.floor(t * 3) % 2 === 0;
  const { len: L, wid: W } = v;
  const isEm = v.emergency;
  const body = (() => {
    if (v.type === 'bicikl' || v.type === 'motor') {
      return (
        <g>
          <rect x={-L / 2} y={-1.4} width={L} height={2.8} rx={1.4} fill="#1f2937" />
          <rect x={-L * 0.15} y={-W / 2} width={L * 0.38} height={W} rx={W / 2} fill={v.fill} stroke="#111827" strokeWidth={0.8} />
          <circle cx={L * 0.05} cy={0} r={W * 0.32} fill="#111827" />
        </g>
      );
    }
    if (v.type === 'tramvaj') {
      return (
        <g>
          <rect x={-L / 2} y={-W / 2} width={L} height={W} rx={5} fill={v.fill} stroke="#111827" strokeWidth={1} />
          <rect x={-L / 2 + 3} y={-W / 2 + 3} width={L - 6} height={W - 6} rx={3} fill="#ffffff" opacity={0.25} />
          {[-L / 6, L / 6].map((k) => (
            <line key={k} x1={k} y1={-W / 2} x2={k} y2={W / 2} stroke="#111827" strokeWidth={1.2} />
          ))}
          <rect x={L / 2 - 6} y={-W / 2 + 2.5} width={3} height={W - 5} fill="#1f2937" opacity={0.6} />
        </g>
      );
    }
    const base = v.type === 'vatrogasci' ? '#dc2626' : v.type === 'policija' ? '#1e3a8a' : v.type === 'hitna' ? '#f8fafc' : v.fill;
    const truck = v.type === 'kamion' || v.type === 'vatrogasci';
    return (
      <g>
        <rect x={-L / 2} y={-W / 2} width={L} height={W} rx={truck ? 2.5 : 5} fill={base} stroke="#111827" strokeWidth={1} />
        {truck ? (
          <>
            <rect x={L / 2 - 11} y={-W / 2 + 1} width={10} height={W - 2} rx={2} fill={base} stroke="#111827" strokeWidth={0.8} />
            <rect x={-L / 2 + 2} y={-W / 2 + 2} width={L - 15} height={W - 4} rx={1.5} fill="#000" opacity={0.1} />
            <rect x={L / 2 - 5} y={-W / 2 + 2.5} width={2.5} height={W - 5} fill="#1f2937" opacity={0.7} />
          </>
        ) : (
          <>
            <rect x={-L / 2 + 6} y={-W / 2 + 2.2} width={L - 13} height={W - 4.4} rx={3.5} fill="#000" opacity={0.14} />
            <rect x={L / 2 - 10} y={-W / 2 + 2.6} width={3.8} height={W - 5.2} rx={1.2} fill="#0f172a" opacity={0.7} />
            <rect x={-L / 2 + 3} y={-W / 2 + 3} width={2.6} height={W - 6} rx={1} fill="#0f172a" opacity={0.55} />
          </>
        )}
        {isEm && (
          <>
            <rect x={-2} y={-W / 2 + 1.5} width={4.5} height={W / 2 - 1.5} fill={blink ? '#ef4444' : '#7f1d1d'} />
            <rect x={-2} y={0} width={4.5} height={W / 2 - 1.5} fill={blink ? '#1e3a8a' : '#3b82f6'} />
            <circle r={W * (blink ? 1.25 : 1.05)} fill={blink ? '#ef4444' : '#3b82f6'} opacity={0.18} />
          </>
        )}
        {v.type === 'hitna' && <rect x={-L / 2 + 5} y={-1.5} width={8} height={3} fill="#dc2626" />}
        {/* prednja svjetla */}
        <rect x={L / 2 - 1.5} y={-W / 2 + 1.5} width={1.5} height={3} fill="#fef9c3" />
        <rect x={L / 2 - 1.5} y={W / 2 - 4.5} width={1.5} height={3} fill="#fef9c3" />
      </g>
    );
  })();
  const ind =
    v.indicator !== 'none' && blink && (v.tGo === null || s < (v.cum.at(-1) ?? 0) * 0.98) ? (
      <g>
        {[L / 2 - 1.5, -L / 2 + 1.5].map((k) => (
          <circle key={k} cx={k} cy={(v.indicator === 'left' ? -1 : 1) * (W / 2 - 0.5)} r={2.6} fill="#fb923c" stroke="#fff7ed" strokeWidth={0.6} />
        ))}
        {[L / 2 - 1.5, -L / 2 + 1.5].map((k) => (
          <circle key={`g${k}`} cx={k} cy={(v.indicator === 'left' ? -1 : 1) * (W / 2 - 0.5)} r={5.5} fill="#fb923c" opacity={0.3} />
        ))}
      </g>
    ) : null;
  const appear = v.tEnter < 0 ? interpolate(t, [0, 0.5], [0, 1], { extrapolateRight: 'clamp' }) : 1;
  return (
    <g transform={`translate(${x}, ${y}) rotate(${-heading})`} filter="url(#shadow)" opacity={appear}>
      {body}
      {ind}
    </g>
  );
};

const VehicleTag: React.FC<{ v: VVehicle; t: number; fps: number; frame: number }> = ({ v, t, fps, frame }) => {
  const { p } = pointAt(v.path, v.cum, sAt(v, t));
  const [x, y] = S(p);
  if (Math.abs(x) > VIEW - 4 || Math.abs(y) > VIEW - 4) return null;
  const moving = v.tGo !== null && t >= v.tGo;
  const tagY = y - v.wid / 2 - 16;
  if (moving && v.order !== null) {
    const sp = spring({ frame: frame - Math.round(v.tGo! * fps), fps, config: { damping: 11, stiffness: 180 } });
    return (
      <g transform={`translate(${x}, ${tagY}) scale(${sp})`}>
        <circle r={12} fill="#22c55e" stroke="#fff" strokeWidth={2.2} />
        <text y={5} fontSize={14} fontWeight={800} textAnchor="middle" fill="#fff" fontFamily="Montserrat, Arial">
          {v.order}
        </text>
      </g>
    );
  }
  const op = v.tEnter < 0 ? 1 : interpolate(t, [v.tArrive - 0.4, v.tArrive], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const light = v.fill === '#f8fafc' || v.fill === '#ffffff' || v.fill === '#eab308';
  const bg = v.emergency ? '#0f2a4a' : v.fill;
  // Montserrat 800 velikim slovima ≈ 8 px po znaku na 11.5 px; textLength jamči da tekst stane u "pilulu".
  const tw = v.label.length * 8;
  const w = tw + 14;
  return (
    <g transform={`translate(${x}, ${tagY})`} opacity={op}>
      <rect x={-w / 2} y={-9.5} width={w} height={19} rx={9.5} fill={bg} stroke="#fff" strokeWidth={1.6} />
      <text y={4.2} fontSize={11.5} fontWeight={800} textAnchor="middle" textLength={tw} lengthAdjust="spacingAndGlyphs" fill={light && !v.emergency ? '#0f172a' : '#fff'} fontFamily="Montserrat, Arial">
        {v.label}
      </text>
    </g>
  );
};

const pedAt = (p: VPed, t: number): Pt => {
  const frac = t <= p.tGo ? p.startFrac : Math.min(1.15, p.startFrac + (t - p.tGo) / p.dur);
  return [p.from[0] + (p.to[0] - p.from[0]) * frac, p.from[1] + (p.to[1] - p.from[1]) * frac];
};

const pedFade = (p: VPed, t: number) => {
  const frac = t <= p.tGo ? p.startFrac : p.startFrac + (t - p.tGo) / p.dur;
  return interpolate(frac, [1, 1.12], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
};

const Pedestrian: React.FC<{ p: VPed; t: number }> = ({ p, t }) => {
  const op = pedFade(p, t);
  if (op <= 0) return null;
  const heading = (Math.atan2(p.to[1] - p.from[1], p.to[0] - p.from[0]) * 180) / Math.PI;
  const walking = t > p.tGo;
  return (
    <g opacity={op}>
      {[-6, 6].map((o, i) => {
        const base = pedAt(p, t - i * 0.15);
        const perp = P(o, heading + 90);
        const [x, y] = S(add(base, perp));
        const sw = walking ? Math.sin(t * 12 + i) * 2.5 : 0;
        return (
          <g key={o} transform={`translate(${x}, ${y}) rotate(${-heading})`} filter="url(#shadow)">
            <ellipse cx={sw * 0.3} cy={0} rx={4.2} ry={7.5} fill={i ? '#f97316' : '#0ea5e9'} />
            <circle cx={0} cy={0} r={3.6} fill="#7c4a2d" />
          </g>
        );
      })}
    </g>
  );
};

const PedTag: React.FC<{ p: VPed; t: number; fps: number; frame: number }> = ({ p, t, fps, frame }) => {
  const [x, y] = S(pedAt(p, t));
  if (t < 2 || Math.abs(x) > VIEW || Math.abs(y) > VIEW || pedFade(p, t) <= 0) return null;
  const moving = t >= p.tGo && p.tGo > 0;
  if (moving) {
    const sp = spring({ frame: frame - Math.round(p.tGo * fps), fps, config: { damping: 11, stiffness: 180 } });
    return (
      <g transform={`translate(${x}, ${y - 20}) scale(${sp})`}>
        <circle r={12} fill="#22c55e" stroke="#fff" strokeWidth={2.2} />
        <text y={5} fontSize={14} fontWeight={800} textAnchor="middle" fill="#fff" fontFamily="Montserrat, Arial">
          {p.order}
        </text>
      </g>
    );
  }
  return (
    <g transform={`translate(${x}, ${y - 20})`}>
      <rect x={-30} y={-9.5} width={60} height={19} rx={9.5} fill="#f59e0b" stroke="#fff" strokeWidth={1.6} />
      <text y={4.2} fontSize={11} fontWeight={800} textAnchor="middle" fill="#0f172a" fontFamily="Montserrat, Arial">
        PJEŠACI
      </text>
    </g>
  );
};
