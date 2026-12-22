/** Zajednički dijelovi crtanih priča: kamera, oblačići, mobitel preko scene, titlovi, logo. */
import type { ReactNode } from 'react';
import { AbsoluteFill, Easing, spring } from 'remotion';
import { Logo } from '../video/PratiFrame';
import { FONT, INK } from './art';
import { alignWords, type DanSeg } from './build';
import { PH, PW } from './screens';

export const W = 1080, H = 1920;
export const c01 = (v: number) => Math.min(1, Math.max(0, v));
export const ease = (v: number) => Easing.inOut(Easing.cubic)(c01(v));
export const out = (v: number) => Easing.out(Easing.cubic)(c01(v));
export const blinkAt = (t: number, o = 0) => (t + o) % 2.7 < 0.12;

export const Svg: React.FC<{ children: ReactNode; cam?: [number, number, number] }> = ({ children, cam = [540, 960, 1] }) => (
  <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
    <g transform={`translate(${W / 2},${H / 2}) scale(${cam[2]}) translate(${-cam[0]},${-cam[1]})`}>{children}</g>
  </svg>
);

export const Bubble: React.FC<{ x: number; y: number; k: number; text: string; right?: boolean }> = ({ x, y, k, text, right }) => {
  const w = text.length * 25 + 70;
  return k <= 0.01 ? null : (
    <g transform={`translate(${x},${y}) scale(${k})`}>
      <path d={right ? 'M30 44l54 44l-2 -50z' : 'M-30 44l-54 44l2 -50z'} fill="#fff" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <rect x={-w / 2} y={-48} width={w} height={96} rx={34} fill="#fff" stroke={INK} strokeWidth={5} />
      <path d={right ? 'M34 38l40 8v-14z' : 'M-34 38l-40 8v-14z'} fill="#fff" />
      <text y={16} fontSize={44} fontFamily={FONT} fontWeight={800} fill={INK} textAnchor="middle">{text}</text>
    </g>
  );
};

export const HandPhone: React.FC<{ x: number; y: number; r?: number; ring?: number; on?: boolean }> = ({ x, y, r = 0, ring = 0, on }) => (
  <g transform={`translate(${x},${y}) rotate(${r})`}>
    <rect x={-32} y={-62} width={64} height={116} rx={12} fill="#1a2036" stroke={INK} strokeWidth={5} />
    <rect x={-24} y={-52} width={48} height={94} rx={6} fill={on ? '#22c55e' : '#33405f'} />
    {ring > 0 && [46, 70].map((d, i) => (
      <g key={d} fill="none" stroke="#e23d3d" strokeWidth={8} strokeLinecap="round" opacity={ring * (1 - i * 0.3)}>
        <path d={`M${d} -40q14 34 0 68M${-d} -40q-14 34 0 68`} />
      </g>
    ))}
  </g>
);

export const FlipClock: React.FC<{ from: string; to: string; k: number }> = ({ from, to, k }) => {
  const m = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  const v = Math.round(m(from) + (m(to) - m(from)) * ease(k));
  const s = `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
  return (
    <g transform="translate(540,470)">
      <rect x={-262} y={-132} width={524} height={264} rx={44} fill="#1d4ed8" stroke="#fff" strokeWidth={12} />
      <rect x={-274} y={-144} width={548} height={288} rx={54} fill="none" stroke={INK} strokeWidth={6} />
      {s.split('').map((c, i) => (
        <text key={i} x={[-172, -72, 0, 72, 172][i]} y={58} fontSize={168} fontFamily={FONT} fontWeight={800} fill="#fff" textAnchor="middle">{c}</text>
      ))}
    </g>
  );
};

/** Mobitel preko zamućene scene. u = sekunde od početka dijela, d = trajanje dijela */
export const Overlay: React.FC<{ scene: ReactNode; u: number; d: number; fps: number; zoom?: number; label?: string; children: ReactNode }> = ({ scene, u, d, fps, zoom = 0, label, children }) => {
  const inn = spring({ frame: u * fps, fps, config: { damping: 16, stiffness: 120 } });
  const ex = Easing.in(Easing.cubic)(c01((u - (d - 0.28)) / 0.28));
  const k = c01(inn) * (1 - ex);
  const z = 0.9 + zoom * 0.1;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ filter: k > 0.02 ? `blur(${(k * 12).toFixed(1)}px)` : undefined, transform: `scale(${1 + k * 0.05})` }}>{scene}</AbsoluteFill>
      <AbsoluteFill style={{ background: '#0b1435', opacity: 0.34 * k }} />
      <div style={{ position: 'absolute', left: (W - PW) / 2, top: 250, transformOrigin: '50% 0%', transform: `translateY(${(1 - inn) * 1500 + ex * 1700}px) rotate(${(1 - inn) * 7}deg) scale(${z})` }}>
        {children}
        {label && (
          <div style={{ position: 'absolute', top: -74, left: 0, right: 0, textAlign: 'center' }}>
            <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: 36, background: '#facc15', color: INK, borderRadius: 40, padding: '8px 30px' }}>{label}</span>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

export const Caption: React.FC<{ s: DanSeg; t: number }> = ({ s, t }) => {
  if (!s.clip || s.id === 'kraj' || s.id === 'poziv') return null; // na kraju tekst već piše na ekranu
  const words = alignWords(s.clip.text, s.clip.words);
  const u = t - s.clipStart;
  if (u < -0.05 || t >= s.to - 0.04) return null;
  const groups: (typeof words)[] = [[]];
  for (const w of words) {
    const g = groups.at(-1)!;
    g.push(w);
    if (g.map((x) => x.text).join(' ').length >= 13 || /[.,?!]$/.test(w.text)) groups.push([]);
  }
  const gs = groups.filter((g) => g.length);
  const g = gs.filter((x) => u >= x[0]!.start - 0.05).at(-1) ?? gs[0]!;
  const p = out((u - g[0]!.start + 0.05) / 0.14);
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top: 1530, textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: 76, lineHeight: 1.12, transform: `scale(${0.86 + 0.14 * p})` }}>
      {g.map((w, i) => (
        <span key={i} style={{ color: u >= w.start - 0.03 && u < w.end + 0.03 ? '#facc15' : '#fff', WebkitTextStroke: `16px ${INK}`, paintOrder: 'stroke fill', marginRight: 18, display: 'inline-block' }}>{w.text}</span>
      ))}
    </div>
  );
};

/** Logo na vrhu, isti kao u ostalim formatima (Prati, Tko je kriv). */
export const TopLogo: React.FC<{ o: number }> = ({ o }) => (
  <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{ position: 'absolute', inset: 0, opacity: o }}>
    <defs><linearGradient id="toplogo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#081a33" stopOpacity={0.9} /><stop offset="1" stopColor="#081a33" stopOpacity={0} /></linearGradient></defs>
    <rect width={W} height={260} fill="url(#toplogo)" />
    <Logo y={92} logoFont="PoppinsV" />
  </svg>
);

export const Steam: React.FC<{ x: number; y: number; t: number }> = ({ x, y, t }) => (
  <g fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round">
    {[0, 1].map((i) => {
      const k = (t * 0.7 + i * 0.5) % 1;
      return <path key={i} d={`M${x + i * 20 - 10} ${y - k * 50}q14 -16 0 -32t0 -32`} opacity={Math.sin(k * Math.PI) * 0.85} />;
    })}
  </g>
);

