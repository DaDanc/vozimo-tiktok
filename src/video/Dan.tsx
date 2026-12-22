/** Format „Dan u autoškoli“: crtana priča s ekranima Vozima. Podaci (trajanja, glas): src/dan/build.ts */
import type { ReactNode } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, Easing, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Car, FONT, Head, INK, LogoIcon, Outdoor, Person, School, SKY } from '../dan/art';
import type { DanProps, DanSeg } from '../dan/build';
import { alignWords } from '../dan/build';
import { Logo } from './PratiFrame';
import { Odvozeno, PH, Podsjetnik, Potvrdi, Predlozi, PW, Uplate } from '../dan/screens';

// Fontovi su u repozitoriju (public/fonts, OFL), pa render ne ovisi o mreži.
if (typeof document !== 'undefined') {
  const h = delayRender('fontovi');
  const ext = 'U+0100-02BA, U+02BD-02C5, U+1E00-1E9F, U+20A0-20AB, U+20AD-20C0';
  const f = (fam: string, file: string, weight: string, range?: string) => new FontFace(fam, `url(${staticFile(`fonts/${file}`)}) format('woff2')`, { weight, ...(range ? { unicodeRange: range } : {}) });
  Promise.all(
    [
      f('PoppinsV', 'poppins-latin-800-normal.woff2', '800'), f('PoppinsV', 'poppins-latin-ext-800-normal.woff2', '800', ext),
      f('InterV', 'inter-latin-wght-normal.woff2', '100 900'), f('InterV', 'inter-latin-ext-wght-normal.woff2', '100 900', ext),
    ].map((x) => x.load().then((l) => (document.fonts as unknown as Set<FontFace>).add(l))),
  ).then(() => continueRender(h));
}

const W = 1080, H = 1920;
const c01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => Easing.inOut(Easing.cubic)(c01(v));
const out = (v: number) => Easing.out(Easing.cubic)(c01(v));
const blinkAt = (t: number, o = 0) => (t + o) % 2.7 < 0.12;

const Svg: React.FC<{ children: ReactNode; cam?: [number, number, number] }> = ({ children, cam = [540, 960, 1] }) => (
  <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
    <g transform={`translate(${W / 2},${H / 2}) scale(${cam[2]}) translate(${-cam[0]},${-cam[1]})`}>{children}</g>
  </svg>
);

const Bubble: React.FC<{ x: number; y: number; k: number; text: string; right?: boolean }> = ({ x, y, k, text, right }) => {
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

const HandPhone: React.FC<{ x: number; y: number; r?: number; ring?: number; on?: boolean }> = ({ x, y, r = 0, ring = 0, on }) => (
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

const FlipClock: React.FC<{ from: string; to: string; k: number }> = ({ from, to, k }) => {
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
const Overlay: React.FC<{ scene: ReactNode; u: number; d: number; fps: number; zoom?: number; label?: string; children: ReactNode }> = ({ scene, u, d, fps, zoom = 0, label, children }) => {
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

const Caption: React.FC<{ s: DanSeg; t: number }> = ({ s, t }) => {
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
const TopLogo: React.FC<{ o: number }> = ({ o }) => (
  <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{ position: 'absolute', inset: 0, opacity: o }}>
    <defs><linearGradient id="toplogo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#081a33" stopOpacity={0.9} /><stop offset="1" stopColor="#081a33" stopOpacity={0} /></linearGradient></defs>
    <rect width={W} height={260} fill="url(#toplogo)" />
    <Logo y={92} logoFont="PoppinsV" />
  </svg>
);

const Steam: React.FC<{ x: number; y: number; t: number }> = ({ x, y, t }) => (
  <g fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round">
    {[0, 1].map((i) => {
      const k = (t * 0.7 + i * 0.5) % 1;
      return <path key={i} d={`M${x + i * 20 - 10} ${y - k * 50}q14 -16 0 -32t0 -32`} opacity={Math.sin(k * Math.PI) * 0.85} />;
    })}
  </g>
);

export const Dan: React.FC<DanProps> = (p) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const F = (s: number) => Math.round(s * fps);
  const seg = (id: string) => p.segs.find((s) => s.id === id)!;
  const cur = p.segs.filter((s) => t >= s.from - 1e-6).at(-1)!;
  const u = t - cur.from, d = cur.to - cur.from;
  const sp = (at: number, damping = 12) => spring({ frame: Math.max(0, frame - F(at)), fps, config: { damping } });
  const since = (id: string) => t - seg(id).from;

  // ---------- 1. jutro ----------
  const ulica = (calm: boolean) => {
    const a = since('jutro');
    const pull = calm ? 1 : ease((a - 0.9) / 1.1);
    const shake = calm ? 0 : Math.sin(a * 60) * 4 * (a % 0.9 < 0.55 ? 1 : 0.1);
    const calls = Math.round(interpolate(a, [0.2, 3.9], [1, 100], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
    const m = since('mir');
    const sip = calm ? ease((m - 0.7) / 0.4) : 0;
    const cup: [number, number] = [118 - sip * 46, -330 - sip * 150];
    const bub: [number, number, number, string, boolean][] = [
      [740, 440, 1.3, 'Kad vozim?', false], [320, 290, 1.75, 'Može u petak?', true], [815, 620, 2.2, 'Kasnim malo!', false], [850, 260, 2.65, 'Halo?', false], [205, 500, 3.1, 'Je l’ danas?', true],
    ];
    return (
      <Svg cam={calm ? [430 + 60 * out(m / 2), 900, 1.16 - 0.06 * out(m / 2)] : [interpolate(pull, [0, 1], [410, 540]), interpolate(pull, [0, 1], [830, 960]), interpolate(pull, [0, 1], [1.95, 1])]}>
        <Outdoor a={SKY.jutro} trees={false}><School /></Outdoor>
        <Car x={730} y={1400} s={0.98} />
        <Person who="stef" x={330} y={1440} s={1.12} t={t} mood={calm ? 'sretan' : 'stres'} blink={calm ? sip > 0.8 || blinkAt(t) : blinkAt(t, 1)} look={calm ? [0, 0] : [0.9, 0.2]}
          L={calm ? [-120, -250] : [-112, -664 + Math.sin(a * 9) * 6]} R={calm ? cup : [150 + shake, -480]} bendL={calm ? 1 : -1} bendR={-1}
          held={calm ? (
            <g transform={`translate(${cup[0] + 6},${cup[1] - 18}) rotate(${-sip * 16})`}>
              <path d="M-30 -34h60l-6 72h-48z" fill="#fff" stroke={INK} strokeWidth={5} strokeLinejoin="round" /><path d="M-28 -10h56l-3 30h-50z" fill="#1d4ed8" />
              {sip < 0.3 && <Steam x={0} y={-46} t={t} />}
            </g>
          ) : <HandPhone x={158 + shake} y={-530} r={8 + shake} ring={a % 0.9 < 0.55 ? 1 : 0.2} on />} />
        {!calm && bub.map(([x, y, at, s, r]) => <Bubble key={s} x={x} y={y} k={sp(seg('jutro').from + at)} text={s} right={r} />)}
        {!calm && (
          <g transform={`translate(560,740) scale(${1 + 0.06 * Math.sin(a * 24)})`}>
            <rect x={-66} y={-38} width={132} height={76} rx={38} fill="#e23d3d" stroke={INK} strokeWidth={5} />
            <text y={19} fontSize={52} fontFamily={FONT} fontWeight={800} fill="#fff" textAnchor="middle">{calls}</text>
          </g>
        )}
      </Svg>
    );
  };

  // ---------- 2. čekanje ----------
  const stajaliste = (here: boolean) => {
    const a = since('ceka');
    const m = since('dosla');
    const wait = Math.min(12, Math.floor(interpolate(a, [0.4, 3.2], [0, 12], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })));
    const weed = -120 + ((a * 330) % 1500);
    const walk = here ? out(m / 0.5) : 0;
    return (
      <Svg cam={[540, 940, here ? 1.04 : 1 + 0.03 * c01(a / 4)]}>
        <Outdoor a={SKY.dan} off={380}>
          <g strokeLinejoin="round">
            <rect x={590} y={640} width={430} height={30} rx={8} fill="#1e3a8a" stroke={INK} strokeWidth={5} />
            <rect x={616} y={670} width={380} height={460} fill="#d9f0fb" opacity={0.55} />
            <path d="M612 670V1200M1000 670V1200" stroke={INK} strokeWidth={16} /><path d="M612 670V1200M1000 670V1200" stroke="#5d6a8a" strokeWidth={7} />
            <rect x={650} y={1040} width={310} height={26} rx={6} fill="#b97a4b" stroke={INK} strokeWidth={5} /><path d="M690 1066v124M920 1066v124" stroke={INK} strokeWidth={10} />
            <rect x={660} y={560} width={290} height={76} rx={14} fill="#fff" stroke={INK} strokeWidth={5} />
            <text x={805} y={614} fontSize={46} fontFamily={FONT} fontWeight={800} fill={INK} textAnchor="middle">FAKULTET</text>
          </g>
        </Outdoor>
        {!here && (
          <g>
            <g transform="translate(805,1250) scale(.86)" opacity={0.75 + 0.2 * Math.sin(a * 5)}>
              <path d="M-90 -10V-400C-90 -480 -60 -500 -40 -505C-110 -560 -90 -690 0 -690C90 -690 110 -560 40 -505C60 -500 90 -480 90 -400V-10Z" fill="#fff" fillOpacity={0.55} stroke={INK} strokeWidth={7} strokeDasharray="20 16" strokeLinecap="round" />
              <text y={-240} fontSize={210} fontFamily={FONT} fontWeight={800} fill={INK} textAnchor="middle">?</text>
            </g>
          </g>
        )}
        {here && (
          <Person who="lucija" x={1180 - 380 * walk} y={1270 - Math.abs(Math.sin(m * 14)) * 16 * (1 - walk)} s={0.9} t={t} mood="sretan" blink={blinkAt(t)} L={[-175 + Math.sin(m * 13) * 28, -640]} R={[112, -240]} bendL={-1} bendR={-1} look={[-0.8, 0]} />
        )}
        <Car x={350} y={1420} s={0.92} />
        <Person who="stef" x={330} y={1490} s={1.1} t={t} mood={here ? 'sretan' : 'dosada'} blink={blinkAt(t, 0.7)} look={here ? [0.9, 0] : [0.5, 0.7]} tilt={here ? 0 : 5}
          L={here ? [-120, -250] : [-116, -262]} R={here ? [178 + Math.sin(m * 11) * 16, -620] : [44, -372]} bendR={here ? 1 : -1}
          held={here ? null : <g transform="translate(66,-368)"><circle r={23} fill="#fff" stroke={INK} strokeWidth={6} /><path d="M0 -13V0L9 6" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" /></g>} />
        {!here && (
          <g transform={`translate(${weed},${1540 - Math.abs(Math.sin(a * 5)) * 50}) rotate(${a * 260})`} fill="none" stroke="#a8743d" strokeWidth={7}>
            <circle r={46} /><ellipse rx={46} ry={20} /><ellipse rx={20} ry={46} /><path d="M-32 -32L32 32M-32 32L32 -32" />
          </g>
        )}
        <g transform="translate(540,300)">
          <rect x={here ? -300 : -250} y={-60} width={here ? 600 : 500} height={120} rx={60} fill={here ? '#16a34a' : '#e23d3d'} stroke={INK} strokeWidth={6} />
          <text y={21} fontSize={58} fontFamily={FONT} fontWeight={800} fill="#fff" textAnchor="middle">{here ? '10:00 na vrijeme' : `čeka ${wait} min`}</text>
        </g>
      </Svg>
    );
  };

  // ---------- 3. bilježnica ----------
  const biljeznica = () => {
    const a = since('biljeznica');
    const pen = Math.sin(a * 16) * 10;
    const q = ['20?', '22?', '23?', '21?'][Math.floor(a / 0.42) % 4];
    return (
      <Svg cam={[540, 960, 1 + 0.03 * c01(a / 4)]}>
        <Outdoor a={SKY.popodne} off={900} />
        <Person who="stef" x={540} y={1330} s={1.32} t={t} mood="stres" blink={blinkAt(t, 0.3)} look={[0, 1]} tilt={Math.sin(a * 3) * 4} L={[-108, -668]} R={[96, -300]} bendL={-1} bendR={-1} />
        <path d="M-60 1120Q540 960 1140 1120V2000H-60Z" fill="#fbbf24" stroke={INK} strokeWidth={7} />
        <path d="M-60 1200Q540 1040 1140 1200" fill="none" stroke="#fff" strokeWidth={14} opacity={0.5} />
        <g transform="translate(540,1230) rotate(-3)" strokeLinejoin="round">
          <rect x={-410} y={-230} width={820} height={480} rx={16} fill="#8a3b2e" stroke={INK} strokeWidth={6} />
          <rect x={-392} y={-216} width={384} height={450} fill="#fffaf0" stroke={INK} strokeWidth={4} /><rect x={8} y={-216} width={384} height={450} fill="#fffaf0" stroke={INK} strokeWidth={4} />
          {Array.from({ length: 6 }, (_, i) => <path key={i} d={`M-376 ${-146 + i * 66}h352M24 ${-146 + i * 66}h352`} stroke="#b9cbe6" strokeWidth={3} />)}
          <g fontFamily={FONT} fontWeight={800} fill="#25408f" fontSize={42}>
            <text x={-370} y={-156}>pon Filip 2 h</text><text x={-370} y={-90}>uto Mia 2 h</text><text x={-370} y={-24}>sri Filip ??</text><text x={-370} y={42}>čet Karlo 1 h</text>
            <text x={34} y={-156}>Filip ukupno:</text>
          </g>
          <path d="M-376 -104h250M-376 -110l246 12" stroke="#c0263c" strokeWidth={7} strokeLinecap="round" />
          <text x={196} y={40} fontSize={170} fontFamily={FONT} fontWeight={800} fill="#c0263c" textAnchor="middle">{q}</text>
          <path d="M60 84q70 -16 140 4t140 -6" fill="none" stroke="#c0263c" strokeWidth={8} strokeLinecap="round" />
          <circle cx={-110} cy={120} r={74} fill="none" stroke="#9a6b3f" strokeWidth={13} opacity={0.45} /><circle cx={-104} cy={126} r={66} fill="none" stroke="#9a6b3f" strokeWidth={5} opacity={0.35} />
        </g>
        <g transform={`translate(${905 + pen},${1290 + pen * 0.6}) rotate(38)`}>
          <rect x={-13} y={-150} width={26} height={140} rx={6} fill="#1d4ed8" stroke={INK} strokeWidth={5} /><path d="M-13 -10h26L0 24z" fill="#fff" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        </g>
        {[[190, 420, 0], [880, 360, 0.5], [930, 640, 0.9], [170, 700, 1.3]].map(([x, y, at], i) => (
          <text key={i} x={x} y={y! + Math.sin(a * 3 + i) * 14} fontSize={130} fontFamily={FONT} fontWeight={800} fill="#fff" stroke={INK} strokeWidth={14} paintOrder="stroke" textAnchor="middle" opacity={c01((a - at!) * 6)} transform={`rotate(${(i % 2 ? 1 : -1) * 12},${x},${y})`}>?</text>
        ))}
      </Svg>
    );
  };

  // ---------- 4. ured ----------
  const ured = (happy: boolean) => {
    const a = since('ured');
    const g = since('gotovo');
    const off = happy ? ease((g - 0.55) / 0.3) : 0;
    const sheet = (x: number, y: number, r: number, i: number) => (
      <g key={i} transform={`translate(${x},${y}) rotate(${r})`}><rect x={-105} y={-13} width={210} height={26} rx={4} fill={['#fff', '#fff4dc', '#e8f0ff'][i % 3]} stroke={INK} strokeWidth={4} /></g>
    );
    const wob = Math.sin(a * 3.2) * 1.4;
    return (
      <Svg cam={[540, 960, 1 + 0.03 * c01(a / 4)]}>
        <rect width={W} height={H} fill="#e9dff5" />
        {Array.from({ length: 10 }, (_, i) => <rect key={i} x={i * 120} width={60} height={1300} fill="#dfd2ef" />)}
        <g strokeLinejoin="round">
          <rect x={90} y={300} width={380} height={400} rx={10} fill="#2f3a72" stroke={INK} strokeWidth={7} />
          <circle cx={380} cy={390} r={34} fill="#ffeeb0" /><path d="M100 700v-130h90v-60h80v90h90v-50h100v150z" fill="#1b2450" />
          {[[206, 540], [300, 620], [390, 590], [130, 600]].map(([x, y], i) => <rect key={i} x={x} y={y} width={22} height={26} fill="#ffd873" />)}
          <path d="M280 300v400M90 500h380" stroke={INK} strokeWidth={7} /><rect x={70} y={700} width={420} height={26} rx={6} fill="#fff" stroke={INK} strokeWidth={5} />
          <rect x={600} y={560} width={420} height={24} rx={5} fill="#b97a4b" stroke={INK} strokeWidth={5} />
          {['#e23d3d', '#1d4ed8', '#fbbf24', '#0f766e', '#e23d3d', '#8a63d2'].map((c, i) => <g key={i} transform={`translate(${624 + i * 64},${376})`}><rect width={56} height={182} rx={5} fill={c} stroke={INK} strokeWidth={5} /><rect x={13} y={26} width={30} height={56} rx={4} fill="#fff" /></g>)}
          <rect x={610} y={660} width={400} height={110} rx={16} fill="#1e3a8a" stroke={INK} strokeWidth={5} /><text x={810} y={736} fontSize={62} fontFamily={FONT} fontWeight={800} fill="#fff" textAnchor="middle">URED</text>
        </g>
        <Person who="marica" x={500} y={1600} s={1.22} t={t} mood={happy ? 'sretan' : 'stres'} blink={blinkAt(t, 1.1)} look={happy ? [0, 0] : [Math.sin(a * 4), 0.7]} tilt={happy ? 0 : Math.sin(a * 4) * 5}
          L={happy ? [-128, -300] : [-118, -620]} R={happy ? [168, -330] : [150, -400 + Math.sin(a * 11) * 14]} bendL={happy ? 1 : -1} bendR={-1}
          held={happy ? null : <g transform={`translate(172,${-450 + Math.sin(a * 11) * 14}) rotate(9)`}><rect x={-58} y={-76} width={116} height={150} rx={5} fill="#fff" stroke={INK} strokeWidth={5} /><path d="M-38 -44h76M-38 -16h76M-38 12h44" stroke="#9fb0cc" strokeWidth={7} strokeLinecap="round" /><text x={14} y={60} fontSize={46} fontFamily={FONT} fontWeight={800} fill="#c0263c">?</text></g>} />
        <g strokeLinejoin="round">
          <rect x={-40} y={1250} width={1160} height={60} rx={8} fill="#c98a55" stroke={INK} strokeWidth={6} /><rect x={0} y={1310} width={1080} height={640} fill="#a86c3d" stroke={INK} strokeWidth={6} />
          <path d="M60 1360h430v600h-430zM590 1360h430v600h-430z" fill="none" stroke="#8a552d" strokeWidth={8} />
          {!happy && Array.from({ length: 17 }, (_, i) => sheet(170 + Math.sin(i * 2.1) * 16 + wob * i * 0.6, 1236 - i * 25, Math.sin(i * 1.7) * 5 + wob, i))}
          {!happy && Array.from({ length: 11 }, (_, i) => sheet(890 + Math.sin(i * 1.3) * 14 - wob * i * 0.5, 1236 - i * 25, Math.sin(i * 2.3) * 5 - wob, i + 1))}
          {!happy && [['Filip?', 540, 1190, -5], ['2. rata?', 700, 1216, 6]].map(([s, x, y, r]) => <g key={s as string} transform={`translate(${x},${y}) rotate(${r})`}><rect x={-84} y={-52} width={168} height={92} fill="#ffe66d" stroke={INK} strokeWidth={5} /><text y={8} fontSize={38} fontFamily={FONT} fontWeight={800} fill={INK} textAnchor="middle">{s}</text></g>)}
          {happy && <g transform="translate(250,1250)"><HandPhone x={0} y={-56} r={-6} on /></g>}
          <g transform="translate(930,1250)" opacity={happy ? 1 : 0}><path d="M-60 0h120M0 0V-150L-70 -230" stroke={INK} strokeWidth={14} strokeLinecap="round" fill="none" /><path d="M-150 -190L-60 -280L-20 -200Z" fill="#0f766e" stroke={INK} strokeWidth={5} /></g>
        </g>
        {happy && off < 1 && <path d="M826 1040L420 1250H880Z" fill="#fff3b0" opacity={0.45 * (1 - off)} />}
        <rect width={W} height={H} fill="#0b1235" opacity={off * 0.94} />
      </Svg>
    );
  };

  // ---------- prijelazi i kraj ----------
  const vozi = (i: 0 | 1 | 2) => {
    const S = [[SKY.jutro, SKY.dan, '07:45', '10:00'], [SKY.dan, SKY.popodne, '10:00', '14:00'], [SKY.popodne, SKY.vecer, '14:00', '19:00']] as const;
    const [A, B, f, g] = S[i]!;
    const x = u * 1500 + i * 700;
    return (
      <Svg>
        <Outdoor a={A} b={B} k={ease(u / d)} off={x} night={i === 2 ? ease(u / d) * 0.35 : 0} />
        {[0, 1, 2, 3, 4].map((k) => <path key={k} d={`M${((k * 311 - u * 2600) % 1500 + 1500) % 1500 - 200} ${1130 + k * 100}h${120 + k * 20}`} stroke="#fff" strokeWidth={8} strokeLinecap="round" opacity={0.5} />)}
        <Car x={540 + interpolate(u, [0, d], [-110, 110])} y={1500} s={1.12} spin={u * 1500} lights={i === 2 && u > d * 0.6} bounce={Math.sin(u * 40) * 3}
          seats={<><g transform="translate(8,-242) scale(.42)"><Head who="stef" mood="miran" look={[0.8, 0]} /></g><g transform="translate(92,-240) scale(.4)"><Head who="lucija" mood="sretan" look={[0.8, 0]} /></g></>} />
        <FlipClock from={f} to={g} k={u / (d * 0.8)} />
      </Svg>
    );
  };
  const kraj = () => {
    const a = since('kraj');
    const pan = ease((a - 0.35) / 1.2);
    const b = since('poziv');
    const icon = sp(seg('kraj').from + 0.95, 11), word = out((a - 1.2) / 0.4), sub = out((a - 1.7) / 0.4), pill = b > 0 ? sp(seg('poziv').from + 0.1, 11) : 0;
    return (
      <AbsoluteFill>
        <Svg cam={[540, 960 - 760 * pan, 1]}>
          <Outdoor a={SKY.noc} night={1} off={300 + a * 130} />
          <Car x={250 + a * 300} y={1500} s={0.95} spin={a * 420} lights />
        </Svg>
        <AbsoluteFill style={{ alignItems: 'center', fontFamily: FONT, fontWeight: 800, color: '#fff' }}>
          <div style={{ marginTop: 440, transform: `scale(${icon})` }}><LogoIcon size={300} dark /></div>
          <div style={{ fontSize: 150, letterSpacing: -2, lineHeight: 1.1, opacity: word, transform: `translateY(${(1 - word) * 40}px)` }}>vozimo<span style={{ color: '#60A5FA' }}>.eu</span></div>
          <div style={{ fontSize: 54, opacity: sub, transform: `translateY(${(1 - sub) * 30}px)`, marginTop: 10 }}>Autoškola na jednom mjestu</div>
          <div style={{ marginTop: 90, transform: `scale(${pill})`, background: '#facc15', color: INK, borderRadius: 60, padding: '26px 54px', fontSize: 50, textAlign: 'center', lineHeight: 1.2 }}>Prvih 10 autoškola<br />kreće besplatno</div>
        </AbsoluteFill>
      </AbsoluteFill>
    );
  };

  const popAfter = (at: number) => c01(spring({ frame: Math.max(0, frame - F(at)), fps, config: { damping: 11 } }));
  let body: ReactNode;
  const T = 0.75; // trajanje dodira
  const press = (at: number) => cur.from + at + T * 0.45;
  const tapK = (at: number) => (u - at) / T;
  const tap = { predlozi: d * 0.36, potvrdi: d * 0.68, odvozeno: d * 0.36 };
  switch (cur.id) {
    case 'jutro': body = ulica(false); break;
    case 'ui-termin': {
      const sw = ease((u - tap.predlozi - 0.6) / 0.4);
      body = (
        <Overlay scene={ulica(true)} u={u} d={d} fps={fps} label={sw < 0.5 ? 'Štefov mobitel' : 'Lucijin mobitel'} zoom={ease((u - tap.potvrdi + 0.45) / 0.5) * 0.5}>
          <div style={{ position: 'relative', width: PW, height: PH }}>
            {sw < 1 && <div style={{ position: 'absolute', transform: `translateX(${-sw * 950}px) rotate(${-sw * 8}deg)` }}><Predlozi fill={(u - 0.35) / 0.28} tap={tapK(tap.predlozi)} /></div>}
            {sw > 0 && <div style={{ position: 'absolute', transform: `translateX(${(1 - sw) * 950}px) rotate(${(1 - sw) * 8}deg)` }}><Potvrdi tap={tapK(tap.potvrdi)} pop={popAfter(press(tap.potvrdi))} /></div>}
          </div>
        </Overlay>
      );
      break;
    }
    case 'mir': body = ulica(true); break;
    case 'put1': body = vozi(0); break;
    case 'ceka': body = stajaliste(false); break;
    case 'ui-podsjetnik': body = <Overlay scene={stajaliste(false)} u={u} d={d} fps={fps} zoom={ease((u - 0.9) / 0.6)} label="Lucijin mobitel"><Podsjetnik k={sp(cur.from + 0.75, 11)} /></Overlay>; break;
    case 'dosla': body = stajaliste(true); break;
    case 'put2': body = vozi(1); break;
    case 'biljeznica': body = biljeznica(); break;
    case 'ui-odvozeno': body = (
      <Overlay scene={biljeznica()} u={u} d={d} fps={fps} zoom={ease((u - 0.6) / 0.6)} label="Štefov mobitel">
        <Odvozeno tap={tapK(tap.odvozeno)} pop={popAfter(press(tap.odvozeno))} h={22 + 2 * ease((t - press(tap.odvozeno) - 0.1) / 0.6)} />
      </Overlay>
    ); break;
    case 'put3': body = vozi(2); break;
    case 'ured': body = ured(false); break;
    case 'ui-uplate': body = <Overlay scene={ured(u > d * 0.5)} u={u} d={d} fps={fps} zoom={ease((u - 1.1) / 0.7) * 0.6} label="Maričin mobitel"><Uplate k={u} /></Overlay>; break;
    case 'gotovo': body = ured(true); break;
    default: body = kraj();
  }

  const sfx = (key: string, at: number, file: string, volume: number, len = 1.5) => (
    <Sequence key={key} from={F(at)} durationInFrames={F(len)}><Audio src={staticFile(`sfx/${file}`)} volume={volume} /></Sequence>
  );
  const S = (id: string) => seg(id).from;
  const D = (id: string) => seg(id).to - seg(id).from;
  const voiced = p.segs.some((s) => s.clip?.src);
  const total = p.durationInFrames / fps;
  return (
    <AbsoluteFill style={{ background: '#0b1235' }}>
      {body}
      <TopLogo o={p.segs.some((s) => s.id === 'kraj') ? 1 - ease((t - seg('kraj').from - 0.2) / 0.5) : 1} />
      <Caption s={cur} t={t} />
      {p.segs.map((s) => s.clip?.src ? <Sequence key={s.id} from={F(s.clipStart)} durationInFrames={Math.ceil((s.clip.duration + 0.3) * fps)}><Audio src={staticFile(s.clip.src)} /></Sequence> : null)}
      <Audio src={staticFile('sfx/dan-muzika.mp3')} volume={(f) => (voiced ? 0.22 : 0.6) * c01((total - f / fps) / 1.2)} />
      {[0, 0.9, 1.8, 2.7, 3.6].map((x) => sfx(`r${x}`, S('jutro') + x, 'dan-zvono.wav', 0.35, 0.6))}
      {[1.3, 1.75, 2.2, 2.65, 3.1].map((x) => sfx(`b${x}`, S('jutro') + x, 'pop.wav', 0.4, 0.4))}
      {['ui-termin', 'ui-podsjetnik', 'ui-odvozeno', 'ui-uplate', 'put1', 'put2', 'put3'].map((i) => sfx(`w${i}`, S(i), 'whoosh.wav', 0.35, 1))}
      {sfx('t1', S('ui-termin') + D('ui-termin') * 0.36 + T * 0.45, 'pop.wav', 0.5, 0.4)}
      {sfx('t2', S('ui-termin') + D('ui-termin') * 0.68 + T * 0.45, 'ding.wav', 0.45)}
      {sfx('t3', S('ui-podsjetnik') + 0.75, 'ding.wav', 0.5)}
      {sfx('t4', S('ui-odvozeno') + D('ui-odvozeno') * 0.36 + T * 0.45, 'ding.wav', 0.45)}
      {sfx('t5', S('gotovo') + 0.55, 'tick.wav', 0.6, 0.4)}
      {sfx('t6', S('kraj') + 0.95, 'pop.wav', 0.5, 0.4)}
      {sfx('t7', S('poziv') + 0.1, 'ding.wav', 0.4)}
    </AbsoluteFill>
  );
};
