import { loadFont } from '@remotion/google-fonts/Montserrat';
import { loadFont as loadPoppins } from '@remotion/google-fonts/Poppins';
import { AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Kriv3D } from './Kriv3D';
import { KrivFrame2D } from './KrivFrame2D';
import type { KrivProps } from './kriv-types';

const { fontFamily } = loadFont('normal', { weights: ['700', '800'], subsets: ['latin', 'latin-ext'] });
const { fontFamily: poppins } = loadPoppins('normal', { weights: ['800'], subsets: ['latin'] });
const FONT = `${fontFamily}, "Noto Color Emoji", "Apple Color Emoji", sans-serif`;

/** Format „Tko je kriv?“ (2D ili 3D prema props.variant). */
export const Kriv: React.FC<KrivProps> = (p) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const F = (sec: number) => Math.round(sec * fps);
  const pop = (start: number) => spring({ frame: frame - F(start), fps, config: { damping: 12 } });
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ background: '#0b1220' }}>
      {p.variant === '3d' ? (
        <Kriv3D p={p} t={t} font={FONT} logoFont={poppins} pop={pop} />
      ) : (
        <KrivFrame2D p={p} t={t} font={FONT} logoFont={poppins} pop={pop} />
      )}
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
      <Sequence from={F(p.crashAt)} durationInFrames={F(1.2)}>
        <Audio src={staticFile('sfx/sudar.wav')} volume={0.8} />
      </Sequence>
      <Sequence from={F(p.rewind[0])} durationInFrames={F(1.2)}>
        <Audio src={staticFile('sfx/whoosh.wav')} volume={0.45} playbackRate={0.7} />
      </Sequence>
      {p.badges.map((b, i) => (
        <Sequence key={i} from={F(b.from)} durationInFrames={F(0.4)}>
          <Audio src={staticFile('sfx/pop.wav')} volume={0.4} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
