/**
 * Banner za TikTok profil (3:1, 1920×640): samo puni vozimo.eu logo (ikona + "vozimo.eu", Poppins 800)
 * u bojama za tamnu pozadinu, kao BrandLogo tone="dark" na webu. Logo je u sredini da preživi rezanje.
 * npx remotion still src/video/index.ts Banner out/banner.png
 */
import { loadFont } from '@remotion/google-fonts/Poppins';
import { AbsoluteFill } from 'remotion';

const { fontFamily } = loadFont('normal', { weights: ['800'], subsets: ['latin'] });

/** Ikona iz vozimo/public/brand (varijanta za tamnu pozadinu, bez pločice). */
const Icon: React.FC<{ size: number }> = ({ size }) => (
  <svg viewBox="0 0 100 100" width={size} height={size}>
    <path d="M8 14h24l24 72H40Z" fill="#60A5FA" stroke="#60A5FA" strokeWidth={4} strokeLinejoin="round" />
    <path d="M68 14h24L60 86H40Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
    <path d="M79 21 52 80" stroke="#1E3A8A" strokeWidth={3.5} strokeDasharray="7 6" strokeLinecap="round" />
  </svg>
);

export const Banner: React.FC = () => (
  <AbsoluteFill
    style={{
      background: 'radial-gradient(ellipse at 50% 45%, #1E3A8A 0%, #142a66 45%, #0F172A 100%)',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 34 }}>
      <Icon size={230} />
      <div style={{ fontFamily, fontWeight: 800, fontSize: 168, lineHeight: 1, letterSpacing: -2, whiteSpace: 'nowrap' }}>
        <span style={{ color: '#FFFFFF' }}>vozimo</span>
        <span style={{ color: '#60A5FA' }}>.eu</span>
      </div>
    </div>
  </AbsoluteFill>
);
