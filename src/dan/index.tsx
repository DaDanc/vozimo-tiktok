/** Zaseban ulaz za format „Dan u autoškoli“ (ne učitava Google fontove ostalih formata). */
import { Composition, registerRoot } from 'remotion';
import { Dan } from '../video/Dan';
import { buildDan, type DanProps } from './build';

const Root: React.FC = () => (
  <Composition id="Dan" component={Dan} width={1080} height={1920} fps={30} durationInFrames={1350} defaultProps={buildDan('d001', {}) as DanProps}
    calculateMetadata={({ props }) => ({ durationInFrames: props.durationInFrames, fps: props.fps })} />
);
registerRoot(Root);
