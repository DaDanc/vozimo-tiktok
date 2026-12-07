import { LAW, type RuleId } from '../engine/law.js';
import type { EngineResult, Situation, Vehicle } from '../engine/types.js';
import { shuffle } from './build.js';

type Gender = 'm' | 'n';
interface Label {
  /** Kratko ime za odgovore ("plavi", "hitna", "pješaci"). */
  short: string;
  /** Nominativ ("plavi auto"). */
  nom: string;
  /** Akuzativ ("plavi auto", "vozilo hitne pomoći", "pješake"). */
  acc: string;
  gender: Gender | 'pl';
}

const NOUN: Record<string, string> = {
  auto: 'auto',
  kamion: 'kamion',
  motor: 'motor',
  bicikl: 'bicikl',
  tramvaj: 'tramvaj',
};

export function labelOf(s: Situation, id: string): Label {
  const p = s.pedestrians.find((x) => x.id === id);
  if (p) return { short: 'pješaci', nom: 'pješaci', acc: 'pješake', gender: 'pl' };
  const v = s.vehicles.find((x) => x.id === id)!;
  return vehicleLabel(v);
}

export function vehicleLabel(v: Vehicle): Label {
  if (v.type === 'hitna') return { short: 'hitna', nom: 'vozilo hitne pomoći', acc: 'vozilo hitne pomoći', gender: 'n' };
  if (v.type === 'policija') return { short: 'policija', nom: 'policijsko vozilo', acc: 'policijsko vozilo', gender: 'n' };
  if (v.type === 'vatrogasci')
    return { short: 'vatrogasci', nom: 'vatrogasno vozilo', acc: 'vatrogasno vozilo', gender: 'n' };
  const noun = NOUN[v.type]!;
  return { short: v.color, nom: `${v.color} ${noun}`, acc: `${v.color} ${noun}`, gender: 'm' };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const rel = (g: Label['gender']) => (g === 'n' ? 'koje' : g === 'pl' ? 'koji' : 'koji');

export function answerText(s: Situation, groups: string[][], stopped: string[]): string {
  const g = groups
    .map((grp) => {
      const names = grp.map((id) => labelOf(s, id).short);
      return names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} i ${names.at(-1)} zajedno`;
    })
    .join(' → ');
  if (!stopped.length) return g;
  const st = stopped.map((id) => labelOf(s, id).short).join(' i ');
  return `${g} (${st} čeka zeleno)`;
}

/** Tri ponuđena odgovora: točan + dva uvjerljiva pogrešna. */
export function makeOptions(
  s: Situation,
  groups: string[][],
  stopped: string[],
  r: () => number,
): { options: string[]; correctIndex: number } {
  const correct = answerText(s, groups, stopped);
  const ids = groups.flat();
  const candidates = new Set<string>();
  // strogi redoslijedi (permutacije)
  for (const perm of permutations(ids)) candidates.add(answerText(s, perm.map((x) => [x]), stopped));
  if (ids.length === 2) candidates.add(answerText(s, [ids], stopped));
  // vozilo koje stoji na crveno "prolazi"
  if (stopped.length) {
    for (const perm of permutations([...ids, ...stopped]).slice(0, 24))
      candidates.add(answerText(s, perm.map((x) => [x]), []));
  }
  candidates.delete(correct);
  const firstOf = (t: string) => t.split(' → ')[0];
  const pool = shuffle([...candidates], r).sort(
    (a, b) => Number(firstOf(a) === firstOf(correct)) - Number(firstOf(b) === firstOf(correct)),
  );
  const wrong = pool.slice(0, 2);
  const options = shuffle([correct, ...wrong], r);
  return { options, correctIndex: options.indexOf(correct) };
}

function permutations<T>(xs: T[]): T[][] {
  if (xs.length <= 1) return [xs];
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));
}

const SIGN_NAME: Record<string, string> = {
  SIGN_B01: '„raskrižje s cestom s prednošću prolaska“',
  SIGN_B02: 'STOP',
};

/** Objašnjenje u 1–2 rečenice, iz pravila koja su stvarno odredila redoslijed. */
export function explain(s: Situation, res: Extract<EngineResult, { status: 'ok' }>): string {
  const waveOf = new Map<string, number>();
  res.groups.forEach((g, i) => g.forEach((id) => waveOf.set(id, i)));
  // vezujuća propuštanja: za svakog tko propušta, ono propuštanje koje ga najdulje drži
  const binding = res.edges.filter((e) => {
    const mine = res.edges.filter((x) => x.yielder === e.yielder);
    const maxW = Math.max(...mine.map((x) => waveOf.get(x.to) ?? -1));
    return (waveOf.get(e.to) ?? -1) === maxW;
  });
  const sentences: { prio: number; text: string }[] = [];
  const L = (id: string) => labelOf(s, id);
  const seen = new Set<string>();

  for (const e of binding) {
    const y = L(e.yielder);
    const t = L(e.to);
    const rule = e.rules[0]!;
    if (seen.has(rule)) continue;
    seen.add(rule);
    switch (rule) {
      case 'EMERGENCY':
        sentences.push({
          prio: 0,
          text: `${cap(t.nom)} ima uključene rotirke i sirenu, pa ga svi moraju propustiti.`,
        });
        break;
      case 'TRAM':
        sentences.push({ prio: 1, text: `Tramvaj ima prednost bez obzira s koje strane dolazi, pa ga ${y.nom} propušta.` });
        break;
      case 'ROUNDABOUT_B01':
        sentences.push({
          prio: 1,
          text: `${cap(y.nom)} ulazi u kružni tok uz znak „raskrižje s cestom s prednošću prolaska“ i propušta ${t.acc} ${rel(t.gender)} je već u kružnom toku.`,
        });
        break;
      case 'SIGN_B01':
      case 'SIGN_B02':
        sentences.push({
          prio: 2,
          text: `${cap(y.nom)} je na sporednoj cesti (znak ${SIGN_NAME[rule]}) i propušta ${t.acc} na cesti s prednošću.`,
        });
        break;
      case 'BIKE_LANE':
        sentences.push({ prio: 2, text: `${cap(y.nom)} pri skretanju presijeca biciklističku traku pa propušta ${t.acc}.` });
        break;
      case 'LEFT_TURN':
        sentences.push({ prio: 3, text: `${cap(y.nom)} skreće ulijevo pa propušta ${t.acc} iz suprotnog smjera.` });
        break;
      case 'RIGHT_HAND':
        sentences.push({
          prio: 4,
          text: `${cap(y.nom)} propušta ${t.acc} ${rel(t.gender)} mu dolazi s desne strane.`,
        });
        break;
      case 'PED_UNCONTROLLED':
      case 'PED_TURNING_CONTROLLED':
        sentences.push({ prio: 2, text: `${cap(y.nom)} mora propustiti pješake na pješačkom prijelazu.` });
        break;
    }
  }
  if (res.notes.includes('MAIN_ROAD_PLATE'))
    sentences.push({ prio: 1, text: 'Dopunska ploča pokazuje da glavna cesta skreće: vozila na njoj imaju prednost, a međusobno vrijede opća pravila (desna strana, skretanje ulijevo).' });
  if (res.notes.includes('LIGHT_FLASHING_YELLOW'))
    sentences.push({ prio: 1, text: 'Žuto trepćuće svjetlo znači povećan oprez, pa vrijede prometni znakovi.' });
  if (res.notes.includes('LIGHT_RED') && res.stopped.length)
    sentences.push({ prio: 2, text: `${cap(res.stopped.map((id) => L(id).nom).join(' i '))} ima crveno svjetlo i čeka.` });
  if (res.notes.includes('LEFT_LEFT_PASS'))
    sentences.push({ prio: 3, text: 'Dva vozila iz suprotnih smjerova koja skreću ulijevo prolaze istodobno, mimoilazeći se desnim stranama.' });
  if (!sentences.length)
    sentences.push({ prio: 9, text: 'Putanje vozila se ne sijeku, pa nitko nikoga ne mora propuštati – prolaze istodobno.' });

  return sentences
    .sort((a, b) => a.prio - b.prio)
    .slice(0, 2)
    .map((x) => x.text)
    .join(' ');
}

export function articlesOf(res: Extract<EngineResult, { status: 'ok' }>): string[] {
  const rules = new Set<RuleId>([...res.edges.flatMap((e) => e.rules), ...res.notes]);
  return [...new Set([...rules].map((r) => LAW[r].short))];
}
