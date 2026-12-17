/** Zajedničko za 2D i 3D „Tko je kriv?“: preslikavanje vremena, logo, naslov, titlovi, efekt premotavanja. */
import type { KrivProps, TimeMap } from './kriv-types';
import type { PratiAudio } from './prati-types';
import { H, W } from './prati-types';

export function simTime(map: TimeMap, t: number): number {
  if (t <= map[0]![0]) return map[0]![1] + (t - map[0]![0]);
  for (let i = 1; i < map.length; i++) {
    const [t0, s0] = map[i - 1]!;
    const [t1, s1] = map[i]!;
    if (t <= t1) return s0 + ((s1 - s0) * (t - t0)) / (t1 - t0 || 1);
  }
  return map[map.length - 1]![1];
}

export const badgeColor = (c: 'green' | 'red' | 'yellow') =>
  c === 'green' ? { bg: '#22c55e', fg: '#052e16' } : c === 'red' ? { bg: '#ef4444', fg: '#fff' } : { bg: '#facc15', fg: '#111827' };

type LogoT = React.FC<{ y: number; logoFont: string }>;
type SubT = React.FC<{ a: PratiAudio; t: number }>;

/** Sloj iznad scene: gradijent i logo, naslov „TKO JE KRIV??“, premotavanje, titlovi. */
export const KrivOverlay: React.FC<{
  p: KrivProps;
  t: number;
  font: string;
  logoFont?: string;
  pop: (s: number) => number;
  rewinding: boolean;
  LogoEl: LogoT;
  SubtitleEl: SubT;
}> = ({ p, t, font, logoFont, pop, rewinding, LogoEl, SubtitleEl }) => {
  const titleK = t < p.titleUntil ? pop(0.1) : Math.max(0, 1 - (t - p.titleUntil) / 0.3);
  const flash = t - p.crashAt;
  return (
    <g>
      <defs>
        <linearGradient id="topk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#081a33" stopOpacity={0.9} />
          <stop offset="1" stopColor="#081a33" stopOpacity={0} />
        </linearGradient>
        <pattern id="scan" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="3" fill="#fff" opacity={0.08} />
        </pattern>
      </defs>
      {flash > 0 && flash < 0.18 && <rect width={W} height={H} fill="#fff" opacity={0.75 * (1 - flash / 0.18)} />}
      {rewinding && (
        <g>
          <rect width={W} height={H} fill="#1e3a8a" opacity={0.22} />
          <rect width={W} height={H} fill="url(#scan)" />
          <text x={W / 2} y={330} fontSize={58} fontWeight={800} fill="#fff" textAnchor="middle" fontFamily={font}>
            ◀◀ PREMOTAVANJE
          </text>
        </g>
      )}
      <rect width={W} height={260} fill="url(#topk)" />
      <LogoEl y={92} logoFont={logoFont ?? font} />
      {titleK > 0.01 && (
        <g transform={`translate(${W / 2}, 560) rotate(-3) scale(${titleK})`}>
          <rect x={-450} y={-110} width={900} height={170} rx={24} fill="#facc15" filter="url(#sh)" />
          <text y={30} fontSize={118} fontWeight={800} fill="#111827" textAnchor="middle" fontStyle="italic" fontFamily={font}>
            TKO JE KRIV??
          </text>
        </g>
      )}
      {p.audio.map((a) => (
        <SubtitleEl key={a.key} a={a as PratiAudio} t={t} />
      ))}
      {p.audio.length > 0 && t >= p.audio.at(-1)!.start && (
        <text x={W / 2} y={1745} fontSize={34} fontWeight={700} fill="#fff" opacity={0.8} textAnchor="middle" fontFamily={font} stroke="#081a33" strokeWidth={6} paintOrder="stroke">
          Vozimo - aplikacija za autoškole
        </text>
      )}
    </g>
  );
};
