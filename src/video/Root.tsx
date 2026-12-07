import { Composition } from 'remotion';
import { Avatar } from './Avatar';
import { Quiz } from './Quiz';
import type { VideoProps } from './types';
import sample from './sample-props.json';

export const RemotionRoot: React.FC = () => (
  <>
  <Composition id="Avatar" component={Avatar} width={1080} height={1080} fps={30} durationInFrames={1} />
  <Composition
    id="Quiz"
    component={Quiz}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={600}
    defaultProps={sample as unknown as VideoProps}
    calculateMetadata={({ props }) => ({ durationInFrames: props.durationInFrames, fps: props.fps })}
  />
  </>
);
