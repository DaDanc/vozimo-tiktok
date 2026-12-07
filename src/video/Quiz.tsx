import { loadFont } from '@remotion/google-fonts/Montserrat';
import { AbsoluteFill, Audio, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Scene } from './Scene';
import { SignGlyph } from './signs';
import type { VideoProps } from './types';

const { fontFamily } = loadFont('normal', { weights: ['600', '700', '800'], subsets: ['latin', 'latin-ext'] });
const EMOJI = '"Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji"';
const FONT = `${fontFamily}, ${EMOJI}, sans-serif`;

const C = {
  bg1: '#081a33',
  bg2: '#11396b',
  light: '#7dd3fc',
  pale: '#e0f2fe',
  dark: '#0f2a4a',
  green: '#22c55e',
};

const SCENE_TOP = 450;
const SCENE_SIZE = 900;
const PANEL_TOP = SCENE_TOP + SCENE_SIZE + 26;

export const Quiz: React.FC<VideoProps> = (p) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const tl = p.timeline;
  const F = (sec: number) => Math.round(sec * fps);

  return (
    <AbsoluteFill style={{ background: `linear-gradient(170deg, ${C.bg1} 0%, ${C.bg2} 100%)`, fontFamily: FONT, color: '#fff' }}>
      <BgDecor t={t} />
      <TopText p={p} t={t} />
      {/* scena */}
      <div
        style={{
          position: 'absolute',
          left: (1080 - SCENE_SIZE) / 2,
          top: SCENE_TOP,
          width: SCENE_SIZE,
          height: SCENE_SIZE,
          borderRadius: 44,
          overflow: 'hidden',
          boxShadow: '0 24px 60px rgba(0,0,0,0.45), 0 0 0 6px rgba(125,211,252,0.35)',
          transform: `scale(${interpolate(spring({ frame, fps, config: { damping: 16 } }), [0, 1], [0.92, 1])})`,
          background: '#dfe9e1',
        }}
      >
        {p.kind === 'intersection' && p.scene ? <Scene scene={p.scene} size={SCENE_SIZE} /> : <SignStage p={p} t={t} />}
        {p.kind === 'intersection' && p.scene && p.scene.panelSigns.length > 0 && <SignPanel p={p} t={t} />}
        <Timer p={p} t={t} />
        <Chip label={p.difficultyLabel} />
      </div>
      <Panel p={p} t={t} />
      {/* zvukovi */}
      {p.audio.map((a) =>
        a.src ? (
          <Sequence key={a.key} from={F(a.start)} durationInFrames={Math.ceil((a.duration + 0.3) * fps)}>
            <Audio src={staticFile(a.src)} />
          </Sequence>
        ) : null,
      )}
      <Sequence from={0} durationInFrames={F(1.2)}>
        <Audio src={staticFile('sfx/whoosh.wav')} volume={0.5} />
      </Sequence>
      {p.options.map((_, i) => (
        <Sequence key={`pop${i}`} from={F(tl.optionsStart + i * 0.22)} durationInFrames={F(0.4)}>
          <Audio src={staticFile('sfx/pop.wav')} volume={0.45} />
        </Sequence>
      ))}
      {Array.from({ length: tl.countdownSecs }, (_, i) => (
        <Sequence key={`tick${i}`} from={F(tl.countdownStart + i)} durationInFrames={F(0.3)}>
          <Audio src={staticFile('sfx/tick.wav')} volume={0.8} />
        </Sequence>
      ))}
      <Sequence from={F(tl.reveal)} durationInFrames={F(1.5)}>
        <Audio src={staticFile('sfx/ding.wav')} volume={0.7} />
      </Sequence>
    </AbsoluteFill>
  );
};

const BgDecor: React.FC<{ t: number }> = ({ t }) => (
  <AbsoluteFill style={{ opacity: 0.12 }}>
    <svg width={1080} height={1920}>
      {Array.from({ length: 9 }, (_, i) => (
        <line key={i} x1={-200 + i * 180 + ((t * 30) % 180)} y1={0} x2={-600 + i * 180 + ((t * 30) % 180)} y2={1920} stroke={C.light} strokeWidth={2} />
      ))}
    </svg>
  </AbsoluteFill>
);

/** Gornji tekst: hook → titlovi govora → pitanje. Titlovi su uvijek na ekranu dok glas govori. */
const TopText: React.FC<{ p: VideoProps; t: number }> = ({ p, t }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // U kratkim stankama između rečenica (nakon otkrivanja) ostaje zadnji titl, da ne bljesne pitanje.
  const cap =
    p.captions.find((c) => t >= c.start && t < c.end) ??
    (t >= p.timeline.reveal ? p.captions.filter((c) => c.start <= t).at(-1) : undefined);
  let text: string;
  let kind: 'hook' | 'cap' | 'q';
  if (t >= p.timeline.ctaStart) {
    text = p.cta;
    kind = 'hook';
  } else if (cap) {
    text = cap.text;
    kind = 'cap';
  } else if (t < p.timeline.hookEnd) {
    text = p.hook;
    kind = 'hook';
  } else {
    text = p.question;
    kind = 'q';
  }
  const startF = Math.round((t >= p.timeline.ctaStart ? p.timeline.ctaStart : 0) * fps);
  const pop = kind === 'hook' ? spring({ frame: frame - startF, fps, config: { damping: 12 } }) : 1;
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top: 190, height: 230, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div
        style={{
          fontSize: kind === 'hook' ? 74 : 64,
          fontWeight: 800,
          lineHeight: 1.12,
          textAlign: 'center',
          transform: `scale(${pop})`,
          color: kind === 'cap' ? '#fff' : kind === 'hook' ? C.pale : C.light,
          textShadow: '0 4px 18px rgba(0,0,0,0.5)',
          letterSpacing: -0.5,
        }}
      >
        {text}
      </div>
    </div>
  );
};

const Chip: React.FC<{ label: string }> = ({ label }) => (
  <div
    style={{
      position: 'absolute',
      left: 24,
      bottom: 24,
      background: C.dark,
      color: C.light,
      fontWeight: 800,
      fontSize: 30,
      padding: '10px 22px',
      borderRadius: 999,
      letterSpacing: 2,
      boxShadow: '0 6px 16px rgba(0,0,0,0.35)',
    }}
  >
    {label}
  </div>
);

/** Uvećani znakovi u kutu scene. */
const SignPanel: React.FC<{ p: VideoProps; t: number }> = ({ p, t }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sc = p.scene!;
  const sp = spring({ frame: frame - Math.round(0.6 * fps), fps, config: { damping: 13 } });
  const size = 150;
  return (
    <div
      style={{
        position: 'absolute',
        left: 22,
        top: 22,
        display: 'flex',
        gap: 12,
        background: 'rgba(255,255,255,0.94)',
        padding: 14,
        borderRadius: 28,
        boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
        transform: `scale(${sp})`,
        transformOrigin: 'top left',
      }}
    >
      {sc.panelSigns.map((code) => (
        <svg key={code} width={code === 'E14' ? size * 0.75 : size} height={size} viewBox={code === 'E14' ? '-38 -50 76 100' : '-50 -50 100 100'}>
          <SignGlyph code={code} r={code === 'E14' ? 36 : 46} svgSigns={sc.svgSigns} mainRoad={sc.mainRoad} arms={sc.arms} />
        </svg>
      ))}
    </div>
  );
};

/** Odbrojavanje 5 s s kružnim timerom. */
const Timer: React.FC<{ p: VideoProps; t: number }> = ({ p, t }) => {
  const tl = p.timeline;
  if (t < tl.countdownStart - 0.3 || t > tl.reveal + 0.4) return null;
  const left = Math.max(0, tl.reveal - t);
  const n = Math.ceil(left);
  const frac = left / tl.countdownSecs;
  const appear = interpolate(t, [tl.countdownStart - 0.3, tl.countdownStart], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fade = interpolate(t, [tl.reveal, tl.reveal + 0.4], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const pulse = 1 + 0.08 * Math.max(0, 1 - ((tl.reveal - t) % 1) * 4);
  const R = 72;
  const circ = 2 * Math.PI * R;
  const urgent = left < 2;
  return (
    <div style={{ position: 'absolute', right: 26, top: 26, opacity: appear * fade, transform: `scale(${appear * pulse})` }}>
      <svg width={180} height={180} viewBox="-90 -90 180 180">
        <circle r={84} fill={C.dark} opacity={0.92} />
        <circle r={R} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth={12} />
        <circle
          r={R}
          fill="none"
          stroke={urgent ? '#f97316' : C.light}
          strokeWidth={12}
          strokeLinecap="round"
          strokeDasharray={`${circ * frac} ${circ}`}
          transform="rotate(-90)"
        />
        <text y={26} fontSize={76} fontWeight={800} textAnchor="middle" fill="#fff" fontFamily={FONT}>
          {n > 0 ? n : '✓'}
        </text>
      </svg>
    </div>
  );
};

/** Donji panel: ponuđeni odgovori → objašnjenje → CTA. */
const Panel: React.FC<{ p: VideoProps; t: number }> = ({ p, t }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tl = p.timeline;
  const showExpl = t >= tl.explStart;
  const explIn = interpolate(t, [tl.explStart, tl.explStart + 0.35], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const ctaIn = interpolate(t, [tl.ctaStart, tl.ctaStart + 0.35], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const revealed = t >= tl.reveal;
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top: PANEL_TOP, height: 330 }}>
      {/* odgovori */}
      <div style={{ position: 'absolute', inset: 0, opacity: 1 - explIn, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {p.options.map((o, i) => {
          const st = Math.round((tl.optionsStart + i * 0.22) * fps);
          const sp = spring({ frame: frame - st, fps, config: { damping: 14 } });
          const correct = i === p.correctIndex;
          const rv = spring({ frame: frame - Math.round(tl.reveal * fps), fps, config: { damping: 12 } });
          const bg = revealed && correct ? C.green : 'rgba(224,242,254,0.96)';
          const fg = revealed && correct ? '#fff' : C.dark;
          return (
            <div
              key={i}
              style={{
                height: 96,
                borderRadius: 28,
                background: bg,
                color: fg,
                display: 'flex',
                alignItems: 'center',
                gap: 22,
                padding: '0 26px',
                fontSize: o.length > 34 ? 31 : o.length > 26 ? 36 : 42,
                fontWeight: 700,
                transform: `translateX(${(1 - sp) * 900}px) scale(${revealed && correct ? 1 + 0.05 * rv : 1})`,
                opacity: revealed && !correct ? 0.35 : 1,
                boxShadow: revealed && correct ? '0 0 0 6px rgba(34,197,94,0.35), 0 12px 30px rgba(0,0,0,0.35)' : '0 8px 20px rgba(0,0,0,0.25)',
              }}
            >
              <div
                style={{
                  minWidth: 62,
                  height: 62,
                  borderRadius: 31,
                  background: revealed && correct ? '#fff' : C.dark,
                  color: revealed && correct ? C.green : C.light,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 800,
                  fontSize: 36,
                }}
              >
                {revealed && correct ? '✓' : 'ABC'[i]}
              </div>
              <span style={{ lineHeight: 1.1 }}>{o}</span>
            </div>
          );
        })}
      </div>
      {/* objašnjenje */}
      {showExpl && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: explIn * (1 - ctaIn),
            transform: `translateY(${(1 - explIn) * 30}px)`,
            background: 'rgba(224,242,254,0.97)',
            color: C.dark,
            borderRadius: 32,
            padding: '26px 32px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 14,
          }}
        >
          <div style={{ fontSize: p.explanation.length > 180 ? 33 : p.explanation.length > 120 ? 37 : 42, fontWeight: 700, lineHeight: 1.22 }}>{p.explanation}</div>
          <div style={{ fontSize: 23, fontWeight: 600, opacity: 0.6 }}>{p.article}</div>
        </div>
      )}
      {/* CTA */}
      {t >= tl.ctaStart && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: ctaIn,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
          }}
        >
          <div
            style={{
              background: C.green,
              color: '#fff',
              fontSize: p.options[p.correctIndex]!.length > 34 ? 38 : 48,
              fontWeight: 800,
              padding: '26px 40px',
              borderRadius: 36,
              textAlign: 'center',
              transform: `scale(${spring({ frame: frame - Math.round(tl.ctaStart * fps), fps, config: { damping: 10 } })})`,
              boxShadow: '0 14px 40px rgba(0,0,0,0.4)',
            }}
          >
            ✓ {p.options[p.correctIndex]}
          </div>
        </div>
      )}
    </div>
  );
};

/** Format "Što znači ovaj znak?": znak se animirano uvećava. */
const SignStage: React.FC<{ p: VideoProps; t: number }> = ({ p, t }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = spring({ frame: frame - 6, fps, config: { damping: 10, stiffness: 90 } });
  const wobble = Math.sin(t * 2) * 2;
  const s = p.sign!;
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 45%, #f0f7ff 0%, #c9dcef 100%)', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ transform: `scale(${0.15 + 0.85 * sp}) rotate(${wobble * (1 - Math.min(1, t / 3))}deg)` }}>
        <svg width={620} height={620} viewBox="-50 -50 100 100" style={{ filter: 'drop-shadow(0 20px 30px rgba(0,0,0,0.35))' }}>
          <SignGlyph code={s.code} r={48} svgSigns={s.img ? [s.code] : []} />
        </svg>
      </div>
    </AbsoluteFill>
  );
};
