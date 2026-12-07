/** Profilna slika za TikTok (1080×1080, sadržaj unutar kruga). npx remotion still src/video/index.ts Avatar out/avatar.png */
import { AbsoluteFill } from 'remotion';

const Car: React.FC<{ x: number; y: number; rot: number; fill: string }> = ({ x, y, rot, fill }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot})`}>
    <rect x={-46} y={-84} width={92} height={168} rx={26} fill={fill} stroke="#0b1730" strokeWidth={6} />
    <rect x={-34} y={-46} width={68} height={42} rx={10} fill="#0b1730" opacity={0.8} />
    <rect x={-34} y={36} width={68} height={26} rx={8} fill="#0b1730" opacity={0.6} />
  </g>
);

const Badge: React.FC<{ x: number; y: number; n: string }> = ({ x, y, n }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={52} fill="#22c55e" stroke="#ffffff" strokeWidth={10} />
    <text y={22} textAnchor="middle" fontSize={64} fontWeight={800} fill="#fff" fontFamily="Arial, Helvetica, sans-serif">
      {n}
    </text>
  </g>
);

export const Avatar: React.FC = () => {
  const road = 250;
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 35%, #1b4f8f 0%, #11396b 40%, #081a33 100%)' }}>
      <svg viewBox="0 0 1080 1080" width={1080} height={1080}>
        <defs>
          <clipPath id="c">
            <circle cx={540} cy={540} r={430} />
          </clipPath>
        </defs>
        <circle cx={540} cy={540} r={438} fill="#7dd3fc" opacity={0.25} />
        <g clipPath="url(#c)">
          <circle cx={540} cy={540} r={430} fill="#cfe9d8" />
          {/* ceste */}
          <rect x={540 - road / 2} y={0} width={road} height={1080} fill="#2b3442" />
          <rect x={0} y={540 - road / 2} width={1080} height={road} fill="#2b3442" />
          {/* rubne crte */}
          {[-1, 1].map((s) => (
            <g key={s} stroke="#ffffff" strokeWidth={8} opacity={0.9}>
              <line x1={540 + (s * road) / 2 - s * 10} y1={0} x2={540 + (s * road) / 2 - s * 10} y2={540 - road / 2} />
              <line x1={540 + (s * road) / 2 - s * 10} y1={540 + road / 2} x2={540 + (s * road) / 2 - s * 10} y2={1080} />
              <line y1={540 + (s * road) / 2 - s * 10} x1={0} y2={540 + (s * road) / 2 - s * 10} x2={540 - road / 2} />
              <line y1={540 + (s * road) / 2 - s * 10} x1={540 + road / 2} y2={540 + (s * road) / 2 - s * 10} x2={1080} />
            </g>
          ))}
          {/* razdjelne isprekidane crte */}
          <g stroke="#ffffff" strokeWidth={9} strokeDasharray="44 34">
            <line x1={540} y1={0} x2={540} y2={540 - road / 2 - 20} />
            <line x1={540} y1={540 + road / 2 + 20} x2={540} y2={1080} />
            <line y1={540} x1={0} y2={540} x2={540 - road / 2 - 20} />
            <line y1={540} x1={540 + road / 2 + 20} y2={540} x2={1080} />
          </g>
          <Car x={600} y={760} rot={0} fill="#38bdf8" />
          <Car x={300} y={600} rot={90} fill="#f8fafc" />
          <Badge x={680} y={650} n="1" />
        </g>
      </svg>
    </AbsoluteFill>
  );
};
