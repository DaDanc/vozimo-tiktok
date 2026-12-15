import { Composition } from 'remotion';
import { Avatar } from './Avatar';
import { Banner } from './Banner';
import { Kriv } from './Kriv';
import type { KrivProps } from './kriv-types';
import { Prati } from './Prati';
import type { PratiProps } from './prati-types';
import { Quiz } from './Quiz';
import type { VideoProps } from './types';
import sample from './sample-props.json';

export const RemotionRoot: React.FC = () => (
  <>
  <Composition id="Banner" component={Banner} width={1920} height={640} fps={30} durationInFrames={1} />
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
  <Composition
    id="Prati"
    component={Prati}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={600}
    defaultProps={{} as PratiProps}
    calculateMetadata={({ props }) => ({ durationInFrames: props.durationInFrames, fps: props.fps })}
  />
  <Composition
    id="Kriv"
    component={Kriv}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={900}
    defaultProps={{} as KrivProps}
    calculateMetadata={({ props }) => ({ durationInFrames: props.durationInFrames, fps: props.fps })}
  />
  </>
);
