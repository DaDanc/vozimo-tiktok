/**
 * Banner za TikTok profil (3:1, 1920×640). Sve važno je u sredini (≈ 1300×420), da preživi rezanje.
 * npx remotion still src/video/index.ts Banner out/banner.png
 */
import { loadFont } from '@remotion/google-fonts/Montserrat';
import { AbsoluteFill } from 'remotion';

const { fontFamily } = loadFont('normal', { weights: ['600', '800'], subsets: ['latin', 'latin-ext'] });

const Car: React.FC<{ x: number; y: number; rot: number; fill: string; s?: number }> = ({ x, y, rot, fill, s = 1 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    <rect x={-23} y={-42} width={46} height={84} rx={13} fill={fill} stroke="#0b1730" strokeWidth={3} />
    <rect x={-17} y={-23} width={34} height={21} rx={5} fill="#0b1730" opacity={0.8} />
    <rect x={-17} y={18} width={34} height={13} rx={4} fill="#0b1730" opacity={0.6} />
  </g>
);

const Badge: React.FC<{ x: number; y: number; n: string; c?: string }> = ({ x, y, n, c = '#22c55e' }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={24} fill={c} stroke="#fff" strokeWidth={5} />
    <text y={10} textAnchor="middle" fontSize={28} fontWeight={800} fill="#fff" fontFamily={fontFamily}>
      {n}
    </text>
  </g>
);

const Pill: React.FC<{ letter: string; text: string; ok?: boolean }> = ({ letter, text, ok }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      background: ok ? '#22c55e' : 'rgba(224,242,254,0.95)',
      color: ok ? '#fff' : '#0f2a4a',
      borderRadius: 18,
      padding: '10px 22px 10px 12px',
      fontSize: 27,
      fontWeight: 700,
      boxShadow: '0 6px 18px rgba(0,0,0,0.25)',
    }}
  >
    <span
      style={{
        width: 40,
        height: 40,
        borderRadius: 20,
        background: ok ? '#fff' : '#0f2a4a',
        color: ok ? '#16a34a' : '#e0f2fe',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 800,
        fontSize: 22,
      }}
    >
      {ok ? '✓' : letter}
    </span>
    {text}
  </div>
);

export const Banner: React.FC = () => {
  const road = 120;
  const cx = 1440;
  const cy = 320;
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(160deg, #081a33 0%, #11396b 60%, #1b4f8f 100%)', fontFamily, color: '#fff' }}>
      {/* diskretne dijagonalne linije kao u videima */}
      <svg width={1920} height={640} style={{ position: 'absolute', inset: 0, opacity: 0.08 }}>
        {Array.from({ length: 14 }, (_, i) => (
          <line key={i} x1={i * 160 - 200} y1={640} x2={i * 160 + 40} y2={0} stroke="#7dd3fc" strokeWidth={2} />
        ))}
      </svg>

      {/* tekst lijevo od sredine */}
      <div style={{ position: 'absolute', left: 330, top: 120, width: 820 }}>
        <div style={{ fontSize: 30, fontWeight: 700, color: '#7dd3fc', letterSpacing: 3 }}>VOZAČKI ISPIT</div>
        <div style={{ fontSize: 60, fontWeight: 800, lineHeight: 1.08, marginTop: 10 }}>Znaš li tko prvi prolazi?</div>
        <div style={{ display: 'flex', gap: 14, marginTop: 30 }}>
          <Pill letter="A" text="plavi → bijeli" />
          <Pill letter="B" text="bijeli → plavi" ok />
          <Pill letter="C" text="zajedno" />
        </div>
        <div style={{ fontSize: 26, fontWeight: 600, color: '#e0f2fe', marginTop: 28, opacity: 0.9 }}>4 nova kviza svaki dan · točno po ZSPC-u</div>
      </div>

      {/* raskrižje desno od sredine */}
      <svg width={1920} height={640} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <clipPath id="card">
            <rect x={cx - 200} y={cy - 200} width={400} height={400} rx={40} />
          </clipPath>
        </defs>
        <rect x={cx - 206} y={cy - 206} width={412} height={412} rx={44} fill="#7dd3fc" opacity={0.25} />
        <g clipPath="url(#card)">
          <rect x={cx - 200} y={cy - 200} width={400} height={400} fill="#cfe9d8" />
          <rect x={cx - road / 2} y={cy - 210} width={road} height={420} fill="#2b3442" />
          <rect x={cx - 210} y={cy - road / 2} width={420} height={road} fill="#2b3442" />
          <g stroke="#fff" strokeWidth={4} strokeDasharray="20 16">
            <line x1={cx} y1={cy - 210} x2={cx} y2={cy - road / 2 - 8} />
            <line x1={cx} y1={cy + road / 2 + 8} x2={cx} y2={cy + 210} />
            <line y1={cy} x1={cx - 210} y2={cy} x2={cx - road / 2 - 8} />
            <line y1={cy} x1={cx + road / 2 + 8} y2={cy} x2={cx + 210} />
          </g>
          {/* bijeli dolazi zdesna plavome → prolazi prvi */}
          <Car x={cx + 30} y={cy + 130} rot={0} fill="#38bdf8" />
          <Car x={cx + 130} y={cy - 30} rot={-90} fill="#f8fafc" />
          <Badge x={cx + 130} y={cy - 84} n="1" />
          <Badge x={cx + 84} y={cy + 130} n="2" c="#0f2a4a" />
        </g>
        <text x={cx} y={cy + 252} textAnchor="middle" fontSize={26} fontWeight={700} fill="#7dd3fc" fontFamily={fontFamily}>
          vozimo.eu
        </text>
      </svg>
    </AbsoluteFill>
  );
};
