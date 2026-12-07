import { staticFile } from 'remotion';

/**
 * Prometni znakovi kao SVG elementi (centar u 0,0, promjer ~2*r).
 * Ako postoji public-domain SVG s Wikimedia Commonsa (public/signs/KOD.svg), koristi se on;
 * B02 i C06 crtamo sami prema Pravilniku NN 92/19 jer na Commonsu postoje samo pod CC BY-SA.
 */
/** Znakovi koje crtamo u kodu (ne treba im SVG). */
export const DRAWN_SIGNS = ['B01', 'B02', 'C06'];

export const SignGlyph: React.FC<{ code: string; r: number; svgSigns: string[]; mainRoad?: [string, string]; arms?: { id: string; angle: number }[] }> = ({
  code,
  r,
  svgSigns,
  mainRoad,
  arms,
}) => {
  if (code === 'E14') return <Plate r={r} mainRoad={mainRoad} arms={arms} />;
  if (svgSigns.includes(code))
    return <image href={staticFile(`signs/${code}.svg`)} x={-r} y={-r} width={2 * r} height={2 * r} preserveAspectRatio="xMidYMid meet" />;
  if (code === 'B01') {
    const h = r * 1.73;
    return (
      <g>
        <polygon points={`${-r},${-h / 2} ${r},${-h / 2} 0,${h / 2}`} fill="#fff" stroke="#d71920" strokeWidth={r * 0.2} strokeLinejoin="round" />
      </g>
    );
  }
  if (code === 'B02') {
    const pts = Array.from({ length: 8 }, (_, i) => {
      const t = ((22.5 + i * 45) * Math.PI) / 180;
      return `${(r * Math.cos(t)).toFixed(2)},${(r * Math.sin(t)).toFixed(2)}`;
    }).join(' ');
    const pts2 = Array.from({ length: 8 }, (_, i) => {
      const t = ((22.5 + i * 45) * Math.PI) / 180;
      return `${(r * 0.9 * Math.cos(t)).toFixed(2)},${(r * 0.9 * Math.sin(t)).toFixed(2)}`;
    }).join(' ');
    return (
      <g>
        <polygon points={pts} fill="#fff" />
        <polygon points={pts2} fill="#d71920" />
        <text x={0} y={r * 0.2} fontSize={r * 0.58} fontWeight={800} textAnchor="middle" fill="#fff" fontFamily="Arial, Helvetica, sans-serif">
          STOP
        </text>
      </g>
    );
  }
  if (code === 'C06') {
    return (
      <g>
        <polygon points={`0,${-r} ${r},0 0,${r} ${-r},0`} fill="#fff" stroke="#111" strokeWidth={r * 0.03} />
        <polygon points={`0,${-r * 0.7} ${r * 0.7},0 0,${r * 0.7} ${-r * 0.7},0`} fill="#f9c80e" />
      </g>
    );
  }
  return null;
};

/** Dopunska ploča E14/E14-1: deblja crna crta = cesta s prednošću prolaska. */
const Plate: React.FC<{ r: number; mainRoad?: [string, string]; arms?: { id: string; angle: number }[] }> = ({ r, mainRoad, arms }) => (
  <g>
    <rect x={-r} y={-r * 0.8} width={2 * r} height={1.6 * r} fill="#fff" stroke="#111" strokeWidth={r * 0.06} rx={r * 0.08} />
    {(arms ?? []).map((a) => {
      const main = mainRoad?.includes(a.id);
      const x = Math.cos((a.angle * Math.PI) / 180) * r * 0.62;
      const y = -Math.sin((a.angle * Math.PI) / 180) * r * 0.62;
      return <line key={a.id} x1={0} y1={0} x2={x} y2={y} stroke="#111" strokeWidth={main ? r * 0.2 : r * 0.07} strokeLinecap="round" />;
    })}
  </g>
);
