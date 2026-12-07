import { Composition } from 'remotion';
import { Quiz } from './Quiz';
import type { VideoProps } from './types';
import sample from './sample-props.json';

export const RemotionRoot: React.FC = () => (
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
);
