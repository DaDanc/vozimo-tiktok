import { loadFont } from '@remotion/google-fonts/Montserrat';
import { loadFont as loadPoppins } from '@remotion/google-fonts/Poppins';
import { AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { PratiFrame } from './PratiFrame';
import type { PratiProps } from './prati-types';

const { fontFamily } = loadFont('normal', { weights: ['700', '800'], subsets: ['latin', 'latin-ext'] });
const { fontFamily: poppins } = loadPoppins('normal', { weights: ['800'], subsets: ['latin'] });
const FONT = `${fontFamily}, "Noto Color Emoji", "Apple Color Emoji", sans-serif`;

/** Format „Prati bijeli auto – koliko grešaka?“ */
export const Prati: React.FC<PratiProps> = (p) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const F = (sec: number) => Math.round(sec * fps);
  const pop = (start: number) => spring({ frame: frame - F(start), fps, config: { damping: 12 } });
  return (
    <AbsoluteFill>
      <PratiFrame p={p} t={frame / fps} font={FONT} logoFont={poppins} pop={pop} />
      {p.audio.map((a) =>
        a.src ? (
          <Sequence key={a.key} from={F(a.start)} durationInFrames={Math.ceil((a.duration + 0.3) * fps)}>
            <Audio src={staticFile(a.src)} />
          </Sequence>
        ) : null,
      )}
      {/* tiha sirena u daljini dok nitko ne govori */}
      {(() => {
        const hook = p.audio.find((a) => a.key === 'hook');
        const from = hook ? hook.start + hook.duration + 0.1 : 0;
        const to = p.endStart + 0.35;
        if (to - from < 1) return null;
        const len = F(to - from);
        return (
          <Sequence from={F(from)} durationInFrames={len}>
            <Audio
              src={staticFile('sfx/sirena.wav')}
              loop
              volume={(f) => 0.045 * Math.min(1, f / F(0.8), (len - f) / F(0.4))}
            />
          </Sequence>
        );
      })()}
      {(p.honks ?? []).filter((h) => h < p.endStart).map((h, i) => (
        <Sequence key={`h${i}`} from={F(h)} durationInFrames={F(0.6)}>
          <Audio src={staticFile('sfx/truba.wav')} volume={0.35} />
        </Sequence>
      ))}
      <Sequence from={0} durationInFrames={F(1.2)}>
        <Audio src={staticFile('sfx/whoosh.wav')} volume={0.5} />
      </Sequence>
      <Sequence from={F(p.endStart)} durationInFrames={F(1.2)}>
        <Audio src={staticFile('sfx/whoosh.wav')} volume={0.5} />
      </Sequence>
      {p.choices.map((_, i) => (
        <Sequence key={i} from={F(p.endStart + 0.35 + i * 0.07)} durationInFrames={F(0.4)}>
          <Audio src={staticFile('sfx/pop.wav')} volume={0.45} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
