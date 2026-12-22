/** Ekrani Vozima na mobitelu (boje i tekstovi kao u „Autoškola Demo“). Širina ekrana 572 px. */
import type { CSSProperties, ReactNode } from 'react';
import { LogoIcon, UI } from './art';

export const PW = 600, PH = 1240;
const TEAL = '#0f766e';
const TXT = '#0f172a', MUT = '#64748b', LINE = '#e2e8f0';
const c01 = (v: number) => Math.min(1, Math.max(0, v));

const card: CSSProperties = { background: '#fff', border: `2px solid ${LINE}`, borderRadius: 22, padding: 26, boxShadow: '0 2px 6px rgba(15,23,42,.05)' };
const btn = (primary: boolean): CSSProperties => ({
  flex: 1, height: 84, borderRadius: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, fontWeight: 700,
  background: primary ? TEAL : '#fff', color: primary ? '#fff' : TXT, border: primary ? 'none' : `2px solid ${LINE}`, boxSizing: 'border-box',
});

const Badge: React.FC<{ kind: 'ceka' | 'potvrdeno' | 'odvozeno' | 'otkazano'; pop?: number; text?: string }> = ({ kind, pop = 1, text }) => {
  const m = { ceka: ['#fef3c7', '#92400e', 'Čeka potvrdu'], potvrdeno: ['#dbeafe', '#1e40af', 'Potvrđeno'], odvozeno: ['#dcfce7', '#166534', 'Odvoženo'], otkazano: ['#fee2e2', '#991b1b', 'Otkazano'] }[kind]!;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: m[0], color: m[1], fontWeight: 700, fontSize: 25, padding: '7px 18px', borderRadius: 99, transform: `scale(${pop})`, transformOrigin: 'left center' }}>
      {kind === 'odvozeno' && <Check c="#166534" s={24} />}
      {kind === 'potvrdeno' && <span style={{ width: 11, height: 11, borderRadius: 9, background: '#1e40af' }} />}
      {text ?? m[2]}
    </span>
  );
};
const Check: React.FC<{ c: string; s: number }> = ({ c, s }) => (
  <svg width={s} height={s} viewBox="0 0 24 24"><path d="M4 13l5 5L20 6" fill="none" stroke={c} strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" /></svg>
);

const NAV: Record<string, string> = {
  Početna: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', Vožnje: 'M4 16v-4l2-5h12l2 5v4zM7 16v2M17 16v2M7 12.5h1M16 12.5h1', Uplatnice: 'M3 7h18v10H3zM12 10.500a1.500 1.500 0 1 0 0.010 0', Uplate: 'M3 7h18v10H3zM12 10.500a1.500 1.500 0 1 0 0.010 0',
  Poruke: 'M4 5h16v11H9l-5 4z', Profil: 'M12 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M5 20c0-8 14-8 14 0', Kandidati: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3 19c0-7 12-7 12 0M16 11a2.500 2.500 0 1 0 0-5M17 14c3 0 4 2 4 5', Raspored: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', Ispiti: 'M6 4h12v16H6zM9 12l2 2 4-4',
};
const Nav: React.FC<{ items: string[]; on: string }> = ({ items, on }) => (
  <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 128, background: '#fff', borderTop: `2px solid ${LINE}`, display: 'flex', paddingTop: 14, boxSizing: 'border-box' }}>
    {items.map((i) => (
      <div key={i} style={{ flex: 1, textAlign: 'center', color: i === on ? TEAL : MUT, fontSize: 19, fontWeight: i === on ? 700 : 500 }}>
        <svg width={42} height={42} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinejoin="round" strokeLinecap="round" style={{ display: 'block', margin: '0 auto 2px' }}><path d={NAV[i]} /></svg>
        {i}
      </div>
    ))}
  </div>
);

const Status: React.FC<{ time: string; dark?: boolean }> = ({ time, dark }) => (
  <div style={{ height: 78, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 44px 0', fontSize: 27, fontWeight: 700, color: dark ? '#fff' : TXT }}>
    <span>{time}</span>
    <svg width={84} height={26} viewBox="0 0 84 26" fill="currentColor"><rect x={0} y={16} width={6} height={9} rx={2} /><rect x={9} y={11} width={6} height={14} rx={2} /><rect x={18} y={6} width={6} height={19} rx={2} /><rect x={27} y={1} width={6} height={24} rx={2} /><rect x={42} y={4} width={36} height={19} rx={6} fill="none" stroke="currentColor" strokeWidth={2.500} /><rect x={46} y={8} width={25} height={11} rx={3} /><rect x={80} y={10} width={3} height={7} rx={1} /></svg>
  </div>
);
const AppHead: React.FC<{ n?: number }> = ({ n = 1 }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '10px 28px 18px', borderBottom: `2px solid ${LINE}`, background: '#fff' }}>
    <div style={{ width: 50, height: 50, borderRadius: 13, background: TEAL, color: '#fff', fontWeight: 800, fontSize: 28, display: 'grid', placeItems: 'center' }}>A</div>
    <div style={{ fontWeight: 700, fontSize: 27, flex: 1 }}>Autoškola Demo</div>
    <div style={{ position: 'relative' }}>
      <svg width={42} height={42} viewBox="0 0 24 24" fill="none" stroke={TXT} strokeWidth={1.900} strokeLinecap="round" strokeLinejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4" /></svg>
      {n > 0 && <span style={{ position: 'absolute', right: -7, top: -9, background: '#b91c1c', color: '#fff', borderRadius: 20, fontSize: 18, fontWeight: 700, width: 28, height: 28, display: 'grid', placeItems: 'center' }}>{n}</span>}
    </div>
  </div>
);

const Tap: React.FC<{ x: number; y: number; k: number }> = ({ x, y, k }) =>
  k <= 0 || k >= 1 ? null : (
    <>
      <div style={{ position: 'absolute', left: x - 44, top: y - 44, width: 88, height: 88, borderRadius: 99, background: 'rgba(15,23,42,.32)', border: '4px solid rgba(255,255,255,.9)', boxSizing: 'border-box', transform: `scale(${k < 0.5 ? 1.25 - k * 0.7 : 0.9})`, opacity: Math.min(1, k * 5, (1 - k) * 4) }} />
      {k > 0.45 && <div style={{ position: 'absolute', left: x - 44, top: y - 44, width: 88, height: 88, borderRadius: 99, border: '6px solid #0f766e', boxSizing: 'border-box', transform: `scale(${1 + (k - 0.45) * 2.6})`, opacity: 1 - (k - 0.45) / 0.55 }} />}
    </>
  );

/** tap: 0→1 kroz animaciju dodira; pritisak je na 0.45. */
export const pressed = (k: number) => k >= 0.45;

export const Phone: React.FC<{ children: ReactNode; bg?: string }> = ({ children, bg = '#f8fafc' }) => (
  <div style={{ width: PW, height: PH, borderRadius: 92, background: '#0b0f1c', padding: 14, boxSizing: 'border-box', boxShadow: '0 50px 110px rgba(5,10,30,.55), inset 0 0 0 3px #4a5470', fontFamily: UI, color: TXT }}>
    <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 78, overflow: 'hidden', background: bg }}>
      {children}
      <div style={{ position: 'absolute', left: '50%', top: 18, width: 164, height: 44, marginLeft: -82, borderRadius: 40, background: '#0b0f1c' }} />
      <div style={{ position: 'absolute', left: '50%', bottom: 12, width: 190, height: 7, marginLeft: -95, borderRadius: 9, background: bg === '#f8fafc' ? '#0f172a' : '#fff', opacity: 0.8 }} />
    </div>
  </div>
);

const Field: React.FC<{ l: string; v: string; on: number }> = ({ l, v, on }) => (
  <div style={{ marginBottom: 22 }}>
    <div style={{ fontSize: 24, fontWeight: 600, marginBottom: 9 }}>{l}</div>
    <div style={{ height: 82, borderRadius: 16, border: `2px solid ${on > 0 && on < 1 ? TEAL : '#cbd5e1'}`, background: '#fff', display: 'flex', alignItems: 'center', padding: '0 24px', fontSize: 29, fontWeight: 600 }}>
      <span style={{ opacity: c01(on * 2), transform: `translateY(${(1 - c01(on * 2)) * 14}px)` }}>{v}</span>
    </div>
  </div>
);

/** Instruktor predlaže termin. fill 0→4, tap 0→1 */
export const Predlozi: React.FC<{ fill: number; tap: number }> = ({ fill, tap }) => (
  <Phone>
    <Status time="07:46" />
    <AppHead n={0} />
    <div style={{ padding: 28 }}>
      <div style={{ fontSize: 42, fontWeight: 800, marginBottom: 26 }}>Nova vožnja</div>
      <Field l="Kandidat" v="Lucija Barić" on={c01(fill)} />
      <Field l="Dan" v="Sutra" on={c01(fill - 1)} />
      <Field l="Vrijeme" v="10:00–11:30" on={c01(fill - 2)} />
      <Field l="Polazak" v="Fakultet" on={c01(fill - 3)} />
      <div style={{ ...btn(true), marginTop: 14, background: pressed(tap) ? '#0b5a54' : TEAL }}>{pressed(tap) ? 'Poslano' : 'Predloži termin'}</div>
    </div>
    <Tap x={286} y={862} k={tap} />
    <Nav items={['Početna', 'Vožnje', 'Kandidati', 'Poruke', 'Profil']} on="Vožnje" />
  </Phone>
);

/** Kandidat potvrđuje. */
export const Potvrdi: React.FC<{ tap: number; pop: number }> = ({ tap, pop }) => {
  const ok = pressed(tap);
  return (
    <Phone>
      <Status time="07:46" />
      <AppHead n={ok ? 0 : 1} />
      <div style={{ padding: 28 }}>
        <div style={{ fontSize: 42, fontWeight: 800, marginBottom: 28 }}>Bok, Lucija!</div>
        <div style={{ fontSize: 27, fontWeight: 600, marginBottom: 14 }}>Sljedeća vožnja</div>
        <div style={card}>
          <div style={{ fontSize: 34, fontWeight: 800 }}>Sutra · 10:00–11:30</div>
          <div style={{ fontSize: 25, color: MUT, margin: '8px 0 18px' }}>2 sata vožnje (90 min) · Štef</div>
          {ok ? <Badge kind="potvrdeno" pop={0.6 + 0.4 * pop} /> : <Badge kind="ceka" text="Čeka tvoju potvrdu" />}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 26, fontWeight: 600, margin: '22px 0' }}>
            <svg width={28} height={34} viewBox="0 0 24 30"><path d="M12 1a11 11 0 0 1 11 11c0 8-11 17-11 17S1 20 1 12A11 11 0 0 1 12 1z" fill="#be123c" /><circle cx={12} cy={12} r={4.500} fill="#fff" /></svg>
            <span style={{ textDecoration: 'underline', textUnderlineOffset: 6 }}>Fakultet</span>
          </div>
          <div style={{ fontSize: 24, color: MUT, marginBottom: 24 }}>Bilješka instruktora: <b style={{ color: TXT, fontWeight: 600 }}>vožnja po gradu</b></div>
          {ok ? (
            <div style={{ height: 84, borderRadius: 18, background: '#eff6ff', color: '#1e40af', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, fontSize: 29, fontWeight: 700, opacity: c01(pop) }}><Check c="#1e40af" s={34} />Termin je potvrđen</div>
          ) : (
            <div style={{ display: 'flex', gap: 16 }}><div style={btn(true)}>Potvrdi</div><div style={btn(false)}>Ne mogu</div></div>
          )}
        </div>
        <div style={{ ...card, marginTop: 26 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26, fontWeight: 600 }}><span>Odvoženo</span><span><b style={{ fontSize: 32 }}>24 / 35</b> sati</span></div>
          <div style={{ height: 14, borderRadius: 9, background: LINE, marginTop: 16 }}><div style={{ height: 14, borderRadius: 9, background: TEAL, width: `${(24 / 35) * 100}%` }} /></div>
        </div>
      </div>
      <Tap x={160} y={645} k={tap} />
      <Nav items={['Početna', 'Vožnje', 'Uplatnice', 'Poruke', 'Profil']} on="Početna" />
    </Phone>
  );
};

/** Zaključan ekran s podsjetnikom. k = ulazak obavijesti (spring) */
export const Podsjetnik: React.FC<{ k: number }> = ({ k }) => (
  <Phone bg="linear-gradient(165deg,#312e81 0%,#1e3a8a 45%,#0f766e 100%)">
    <Status time="18:00" dark />
    <div style={{ textAlign: 'center', color: '#fff', marginTop: 64 }}>
      <div style={{ fontSize: 32, fontWeight: 600, opacity: 0.9 }}>večer prije vožnje</div>
      <div style={{ fontSize: 158, fontWeight: 700, lineHeight: 1.1, letterSpacing: -4 }}>18:00</div>
    </div>
    <div style={{ position: 'absolute', left: 24, right: 24, top: 450, background: 'rgba(255,255,255,.94)', borderRadius: 36, padding: 26, display: 'flex', gap: 20, transform: `translateY(${(1 - k) * 120}px) scale(${0.85 + 0.15 * k})`, opacity: c01(k * 1.6) }}>
      <div style={{ width: 84, height: 84, borderRadius: 21, background: '#1e3a8a', display: 'grid', placeItems: 'center', flexShrink: 0 }}><LogoIcon size={62} dark /></div>
      <div style={{ flex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 24, color: MUT, marginBottom: 4 }}><span>Vozimo.eu</span><span>sada</span></div>
        <div style={{ fontSize: 31, fontWeight: 800, lineHeight: 1.2 }}>Sutra u 10:00 imaš vožnju</div>
        <div style={{ fontSize: 27, color: '#334155', marginTop: 6 }}>Polazak: Fakultet</div>
      </div>
    </div>
  </Phone>
);

const Ride: React.FC<{ time: string; name: string; kind: 'potvrdeno' | 'odvozeno' | 'otkazano'; pop?: number; hot?: boolean; button?: ReactNode }> = ({ time, name, kind, pop, hot, button }) => (
  <div style={{ ...card, padding: 24, marginBottom: 20, borderLeft: `9px solid ${kind === 'odvozeno' ? '#16a34a' : kind === 'otkazano' ? '#dc2626' : '#3b82f6'}`, boxShadow: hot ? '0 10px 30px rgba(15,23,42,.14)' : card.boxShadow }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div><div style={{ fontSize: 25, color: MUT, fontWeight: 600 }}>{time}</div><div style={{ fontSize: 33, fontWeight: 800, marginTop: 3 }}>{name}</div></div>
      <Badge kind={kind} pop={pop} />
    </div>
    {button}
  </div>
);

/** Instruktor označava „Odvoženo“. h = zbrojeni sati (22→24) */
export const Odvozeno: React.FC<{ tap: number; pop: number; h: number }> = ({ tap, pop, h }) => {
  const ok = pressed(tap);
  return (
    <Phone>
      <Status time="14:02" />
      <AppHead n={0} />
      <div style={{ padding: 28 }}>
        <div style={{ fontSize: 42, fontWeight: 800, marginBottom: 6 }}>Vožnje</div>
        <div style={{ fontSize: 26, color: MUT, fontWeight: 600, marginBottom: 22 }}>Danas</div>
        <Ride time="10:00–11:30" name="Lucija Barić" kind="odvozeno" />
        <Ride time="12:30–14:00" name="Filip Horvat" kind={ok ? 'odvozeno' : 'potvrdeno'} pop={ok ? 0.6 + 0.4 * pop : 1} hot
          button={
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 26, fontWeight: 600, marginTop: 22 }}><span>Odvoženo ukupno</span><span><b style={{ fontSize: 40, color: ok ? '#15803d' : TXT }}>{Math.round(h)}</b> / 35 sati</span></div>
              <div style={{ height: 16, borderRadius: 9, background: LINE, margin: '14px 0 22px' }}><div style={{ height: 16, borderRadius: 9, background: ok ? '#16a34a' : TEAL, width: `${(h / 35) * 100}%` }} /></div>
              <div style={{ ...btn(true), background: ok ? '#dcfce7' : TEAL, color: ok ? '#166534' : '#fff', gap: 14 }}>{ok && <Check c="#166534" s={34} />}{ok ? 'Spremljeno' : 'Odvoženo'}</div>
            </>
          }
        />
        <Ride time="15:00–16:30" name="Mia Radić" kind="potvrdeno" />
      </div>
      <Tap x={290} y={697} k={tap} />
      <Nav items={['Početna', 'Vožnje', 'Kandidati', 'Poruke', 'Profil']} on="Vožnje" />
    </Phone>
  );
};

const Pay: React.FC<{ n: string; paid: string; pct: number; note: string; late: boolean; k: number }> = ({ n, paid, pct, note, late, k }) => (
  <div style={{ padding: '22px 26px', borderTop: `2px solid ${LINE}`, opacity: c01(k), transform: `translateY(${(1 - c01(k)) * 30}px)`, background: late ? '#fffafa' : '#fff' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><b style={{ fontSize: 30 }}>{n}</b><span style={{ fontSize: 23, color: MUT }}>{paid}</span></div>
    <div style={{ height: 12, borderRadius: 9, background: LINE, margin: '13px 0 11px' }}><div style={{ height: 12, borderRadius: 9, background: late ? '#b91c1c' : '#15803d', width: `${pct * c01(k)}%` }} /></div>
    <div style={{ fontSize: 25, fontWeight: 700, color: late ? '#b91c1c' : '#15803d', display: 'flex', gap: 8, alignItems: 'center' }}>{note}{!late && <Check c="#15803d" s={24} />}</div>
  </div>
);

/** Ured: Uplate. k = sekunde od ulaska */
export const Uplate: React.FC<{ k: number }> = ({ k }) => (
  <Phone>
    <Status time="19:01" />
    <AppHead n={0} />
    <div style={{ padding: '26px 28px' }}>
      <div style={{ fontSize: 42, fontWeight: 800 }}>Uplate</div>
      <div style={{ display: 'flex', gap: 34, fontSize: 28, fontWeight: 700, borderBottom: `2px solid ${LINE}`, margin: '18px 0 22px' }}>
        <span style={{ paddingBottom: 13, borderBottom: `5px solid ${TEAL}` }}>Duguju</span><span style={{ color: MUT, fontWeight: 600 }}>Primljeno</span>
      </div>
      <div style={{ display: 'flex', gap: 18, marginBottom: 22 }}>
        {[['Dospjelo', '485,82 €', '4 kandidata'], ['Kasni s ratom', '345,82 €', '2 kandidata']].map(([a, b, c]) => (
          <div key={a} style={{ ...card, flex: 1, padding: 22 }}><div style={{ fontSize: 24, color: MUT, fontWeight: 600 }}>{a}</div><div style={{ fontSize: 37, fontWeight: 800, color: '#b91c1c', margin: '5px 0', whiteSpace: 'nowrap' }}>{b}</div><div style={{ fontSize: 23, color: MUT }}>{c}</div></div>
        ))}
      </div>
      <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 26px', fontSize: 23, fontWeight: 700, color: MUT }}>Kandidat i paket</div>
        <Pay n="Filip Horvat" paid="500 € od 950 €" pct={53} note="2. rata kasni 5 dana" late k={(k - 0.5) / 0.35} />
        <Pay n="Lucija Barić" paid="500 € od 950 €" pct={53} note="3. rata kasni 2 dana" late k={(k - 0.75) / 0.35} />
        <Pay n="Maja Pranjić" paid="950 € od 950 €" pct={100} note="Plaćeno" late={false} k={(k - 1) / 0.35} />
      </div>
    </div>
    <Nav items={['Početna', 'Raspored', 'Kandidati', 'Uplate', 'Profil']} on="Uplate" />
  </Phone>
);

// ------------------------------------------------------------------ ekrani kratkih epizoda (d002–d006)
const Alert: React.FC<{ boja: 'crvena' | 'zuta' | 'zelena'; k?: number; children: ReactNode }> = ({ boja, k = 1, children }) => {
  const [bg, bd, fg] = { crvena: ['#fef2f2', '#dc2626', '#991b1b'], zuta: ['#fffbeb', '#f59e0b', '#92400e'], zelena: ['#f0fdf4', '#16a34a', '#166534'] }[boja]!;
  return <div style={{ background: bg, border: `3px solid ${bd}`, color: fg, borderRadius: 20, padding: '20px 24px', fontSize: 28, fontWeight: 700, lineHeight: 1.3, opacity: c01(k), transform: `scale(${0.85 + 0.15 * k})` }}>{children}</div>;
};
const KNAV = ['Početna', 'Vožnje', 'Uplatnice', 'Poruke', 'Profil'];
const INAV = ['Početna', 'Vožnje', 'Kandidati', 'Poruke', 'Profil'];

/** d002: isti instruktor ne može dobiti dvije vožnje u isto vrijeme. novo: 0→1 promjena sata */
export const Zauzeto: React.FC<{ alarm: number; novo: number; tap: number }> = ({ alarm, novo, tap }) => (
  <Phone>
    <Status time="08:10" />
    <AppHead n={0} />
    <div style={{ padding: 28 }}>
      <div style={{ fontSize: 42, fontWeight: 800, marginBottom: 26 }}>Nova vožnja</div>
      <Field l="Kandidat" v="Filip Horvat" on={1} />
      <Field l="Dan" v="Petak" on={1} />
      <div style={{ marginBottom: 22 }}>
        <div style={{ fontSize: 24, fontWeight: 600, marginBottom: 9 }}>Vrijeme</div>
        <div style={{ height: 82, borderRadius: 16, border: `${novo > 0.5 ? 3 : 4}px solid ${novo > 0.5 ? '#16a34a' : alarm > 0.1 ? '#dc2626' : '#cbd5e1'}`, background: '#fff', display: 'flex', alignItems: 'center', padding: '0 24px', fontSize: 31, fontWeight: 700, overflow: 'hidden', boxSizing: 'border-box' }}>
          <div style={{ transform: `translateY(${22 - novo * 82}px)`, height: 82, lineHeight: '38px' }}><div style={{ height: 82 }}>10:00–11:30</div><div style={{ height: 82 }}>12:00–13:30</div></div>
        </div>
      </div>
      <div style={{ height: 124 }}>
        {novo > 0.5 ? <Alert boja="zelena" k={(novo - 0.5) * 2}>Termin je slobodan</Alert> : <Alert boja="crvena" k={alarm}>U to vrijeme već imaš vožnju: Lucija Barić, 10:00</Alert>}
      </div>
      <div style={{ ...btn(true), marginTop: 22, background: novo > 0.5 ? (pressed(tap) ? '#0b5a54' : TEAL) : '#cbd5e1' }}>{pressed(tap) ? 'Poslano' : 'Predloži termin'}</div>
    </div>
    <Tap x={286} y={884} k={tap} />
    <Nav items={INAV} on="Vožnje" />
  </Phone>
);

/** d003: otkaži cijeli dan. k = sekunde nakon dodira */
export const OtkaziDan: React.FC<{ tap: number; k: number }> = ({ tap, k }) => (
  <Phone>
    <Status time="07:05" />
    <AppHead n={0} />
    <div style={{ padding: '24px 28px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 18 }}><span style={{ fontSize: 42, fontWeight: 800 }}>Vožnje</span><span style={{ fontSize: 26, color: MUT, fontWeight: 600 }}>Danas · 6</span></div>
      <div style={{ ...btn(false), color: '#b91c1c', borderColor: '#fca5a5', background: pressed(tap) ? '#fee2e2' : '#fff', marginBottom: 20, flex: 'none' }}>{pressed(tap) ? 'Dan je otkazan' : 'Otkaži cijeli dan'}</div>
      {[['08:00', 'Karlo Matić'], ['09:30', 'Dora Klarić'], ['11:00', 'Filip Horvat'], ['13:00', 'Mia Radić'], ['14:30', 'Lucija Barić'], ['16:00', 'Toni Grgić']].map(([h, n], i) => {
        const x = c01((k - 0.12 - i * 0.13) / 0.2);
        return (
          <div key={n} style={{ ...card, padding: '17px 22px', marginBottom: 12, borderLeft: `9px solid ${x > 0 ? '#dc2626' : '#3b82f6'}`, display: 'flex', alignItems: 'center', gap: 18 }}>
            <span style={{ fontSize: 25, color: MUT, fontWeight: 600 }}>{h}</span><b style={{ fontSize: 29, flex: 1, textDecoration: x > 0 ? 'line-through' : 'none', color: x > 0 ? MUT : TXT }}>{n}</b>
            <span style={{ zoom: 0.86 }}><Badge kind={x > 0 ? 'otkazano' : 'potvrdeno'} pop={x > 0 ? 0.6 + 0.4 * x : 1} /></span>
          </div>
        );
      })}
    </div>
    <Tap x={286} y={270} k={tap} />
    <Nav items={INAV} on="Vožnje" />
  </Phone>
);

/** d004: upozorenje za liječničko */
export const Lijecnicko: React.FC<{ alarm: number }> = ({ alarm }) => (
  <Phone>
    <Status time="09:15" />
    <AppHead n={alarm > 0.3 ? 1 : 0} />
    <div style={{ padding: 28 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 22, marginBottom: 26 }}>
        <div style={{ width: 92, height: 92, borderRadius: 99, background: '#dbeafe', color: '#1e40af', fontSize: 38, fontWeight: 800, display: 'grid', placeItems: 'center' }}>FH</div>
        <div><div style={{ fontSize: 38, fontWeight: 800 }}>Filip Horvat</div><div style={{ fontSize: 26, color: MUT, fontWeight: 600 }}>B kategorija · Štef</div></div>
      </div>
      <Alert boja="zuta" k={alarm}><div style={{ display: 'flex', gap: 18, alignItems: 'center' }}>
        <svg width={56} height={52} viewBox="0 0 28 26" style={{ flexShrink: 0 }}><path d="M14 2L27 24H1z" fill="#f59e0b" stroke="#f59e0b" strokeWidth={2} strokeLinejoin="round" /><path d="M14 10v7M14 20.500v.2" stroke="#fff" strokeWidth={2.800} strokeLinecap="round" /></svg>
        <span>Liječničko uvjerenje istječe za 30 dana</span></div></Alert>
      <div style={{ ...card, marginTop: 24, padding: 0 }}>
        {[['Osobna iskaznica', 'Predano', true], ['Liječničko uvjerenje', 'Uskoro istječe', false]].map(([a, b, ok], i) => (
          <div key={a as string} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '26px 24px', borderTop: i ? `2px solid ${LINE}` : 'none', fontSize: 26, fontWeight: 600 }}><span>{a}</span><span style={{ color: ok ? '#15803d' : '#b45309', fontWeight: 800, display: 'flex', gap: 8, fontSize: 24 }}>{ok && <Check c="#15803d" s={26} />}{b}</span></div>
        ))}
      </div>
      <div style={{ ...card, marginTop: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26, fontWeight: 600 }}><span>Odvoženo</span><span><b style={{ fontSize: 32 }}>24 / 35</b> sati</span></div>
        <div style={{ height: 14, borderRadius: 9, background: LINE, marginTop: 16 }}><div style={{ height: 14, borderRadius: 9, background: TEAL, width: '68%' }} /></div>
      </div>
    </div>
    <Nav items={INAV} on="Kandidati" />
  </Phone>
);

/** d005: uplatnica i potvrda plaćanja */
export const UplatnicaEkran: React.FC<{ tap: number; pop: number }> = ({ tap, pop }) => {
  const ok = pressed(tap);
  return (
    <Phone>
      <Status time="18:20" />
      <AppHead n={ok ? 0 : 1} />
      <div style={{ padding: 28 }}>
        <div style={{ fontSize: 42, fontWeight: 800, marginBottom: 24 }}>Uplatnice</div>
        <div style={{ ...card, padding: 26 }}>
          <div style={{ fontSize: 32, fontWeight: 800, marginBottom: 20 }}>Ispit iz vožnje</div>
          <svg viewBox="0 0 460 210" width="100%" style={{ display: 'block', marginBottom: 22 }}>
            <rect x={2} y={2} width={456} height={206} rx={12} fill="#fff7ed" stroke="#fdba74" strokeWidth={3} /><path d="M300 2v206" stroke="#fdba74" strokeWidth={3} strokeDasharray="8 7" />
            {[34, 66, 98].map((y, i) => <rect key={y} x={24} y={y} width={[210, 170, 240][i]} height={14} rx={5} fill="#fed7aa" />)}
            {Array.from({ length: 34 }, (_, i) => <rect key={i} x={24 + i * 7.4} y={136} width={(i * 7) % 5 > 2 ? 5 : 2.500} height={50} fill={TXT} />)}
            {[34, 66, 98, 130].map((y) => <rect key={y} x={324} y={y} width={108} height={14} rx={5} fill="#fed7aa" />)}
          </svg>
          {ok ? <Alert boja="zelena" k={pop}><span style={{ display: 'flex', gap: 14, alignItems: 'center' }}><Check c="#166534" s={36} />Potvrda je poslana</span></Alert> : <Alert boja="crvena">Uplatnica još nema potvrdu – bez nje ne možeš na ispit.</Alert>}
          <div style={{ ...btn(true), marginTop: 22, background: ok ? '#dcfce7' : TEAL, color: ok ? '#166534' : '#fff', fontSize: 28 }}>{ok ? 'Spremljeno' : 'Priloži potvrdu o plaćanju'}</div>
        </div>
      </div>
      <Tap x={286} y={ok ? 738 : 775} k={tap} />
      <Nav items={KNAV} on="Uplatnice" />
    </Phone>
  );
};

/** d006: kandidat vidi svoj napredak. h = odvoženi sati */
export const Napredak: React.FC<{ h: number; k: number }> = ({ h, k }) => {
  const done = h >= 34.9;
  const R = 128, C = 2 * Math.PI * R;
  return (
    <Phone>
      <Status time="20:15" />
      <AppHead n={0} />
      <div style={{ padding: 28 }}>
        <div style={{ fontSize: 42, fontWeight: 800, marginBottom: 20 }}>Moj napredak</div>
        <div style={{ ...card, display: 'grid', placeItems: 'center', padding: '26px 0' }}>
          <svg width={330} height={330} viewBox="-165 -165 330 330"><circle r={R} fill="none" stroke={LINE} strokeWidth={30} /><circle r={R} fill="none" stroke={done ? '#16a34a' : TEAL} strokeWidth={30} strokeLinecap="round" strokeDasharray={`${(C * h) / 35} ${C}`} transform="rotate(-90)" />
            <text y={16} fontSize={92} fontWeight={800} textAnchor="middle" fill={TXT} fontFamily={UI}>{Math.round(h)}</text><text y={62} fontSize={30} fontWeight={600} textAnchor="middle" fill={MUT} fontFamily={UI}>od 35 sati</text></svg>
        </div>
        <div style={{ ...card, padding: 0, marginTop: 22 }}>
          {[['Propisi', 'Položeno', true, 0.5], ['Prva pomoć', 'Položeno', true, 0.75], ['Sati vožnje', done ? 'Odvoženo' : `još ${35 - Math.round(h)}`, done, 1], ['Ispit iz vožnje', done ? 'Na redu' : 'Sljedeće', false, 1.25]].map(([a, b, ok, at], i) => (
            <div key={a as string} style={{ display: 'flex', justifyContent: 'space-between', padding: '23px 26px', borderTop: i ? `2px solid ${LINE}` : 'none', fontSize: 28, fontWeight: 600, opacity: c01((k - (at as number)) / 0.25), background: i === 3 && done ? '#eff6ff' : 'transparent' }}><span>{a}</span><span style={{ fontWeight: 800, color: ok ? '#15803d' : '#1e40af', display: 'flex', gap: 10, alignItems: 'center' }}>{b}{ok && <Check c="#15803d" s={28} />}</span></div>
          ))}
        </div>
      </div>
      <Nav items={KNAV} on="Profil" />
    </Phone>
  );
};
