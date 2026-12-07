import {
  armById,
  chordsCross,
  entryPoint,
  exitPoint,
  inOpenArc,
  movementOf,
  resolveExit,
  ringArc,
  sideOf,
} from './geometry.js';
import type { RuleId } from './law.js';
import type { Arm, EngineResult, Situation, Vehicle, YieldEdge } from './types.js';

export class Unsupported extends Error {}

const EMERGENCY_TYPES = new Set(['hitna', 'policija', 'vatrogasci']);
const isEmergency = (v: Vehicle) => EMERGENCY_TYPES.has(v.type) && v.emergencySignals === true;
const isTram = (v: Vehicle) => v.type === 'tramvaj';

interface Ctx {
  s: Situation;
  lightsMode: 'none' | 'active' | 'flashing';
  sideArms: Set<string>;
  exits: Map<string, Arm>;
  notes: Set<RuleId>;
}

/**
 * Izračunaj redoslijed prolaska. Vraća 'unsupported' za svaku situaciju za koju pravilo
 * nije sa sigurnošću utvrđeno (vidi docs/PROVJERA.md) i 'deadlock' kad pravila ne daju
 * redoslijed (zakon ne propisuje rješenje – takvi scenariji se ne objavljuju).
 */
export function solve(s: Situation): EngineResult {
  try {
    return solveInner(s);
  } catch (e) {
    if (e instanceof Unsupported) return { status: 'unsupported', reason: e.message };
    throw e;
  }
}

function fail(msg: string): never {
  throw new Unsupported(msg);
}

function solveInner(s: Situation): EngineResult {
  const ix = s.intersection;
  const ctx = validate(s);
  const { exits, notes } = ctx;

  // 1) Semafor: crveno = stoji (čl. 59/1 t.1); zeleno = smije (čl. 59/1 t.2, čl. 34/2 – svjetla ispred znakova)
  const stopped: string[] = [];
  const movers: Vehicle[] = [];
  for (const v of s.vehicles) {
    const arm = armById(ix, v.arm);
    if (ctx.lightsMode === 'active' && arm.light === 'red') {
      stopped.push(v.id);
      notes.add('LIGHT_RED');
    } else movers.push(v);
  }
  if (ctx.lightsMode === 'active') notes.add('LIGHT_GREEN');
  if (ctx.lightsMode === 'flashing') {
    notes.add('LIGHT_FLASHING_YELLOW');
    notes.add('OBEY_SIGNS');
  }
  if (ix.mainRoad) notes.add('MAIN_ROAD_PLATE');

  // 2) Parovi vozila
  const edges: YieldEdge[] = [];
  for (let i = 0; i < movers.length; i++) {
    for (let j = i + 1; j < movers.length; j++) {
      const a = movers[i]!;
      const b = movers[j]!;
      const e = decidePair(ctx, a, b);
      if (e) edges.push(e);
    }
  }

  // 3) Pješaci na obilježenom prijelazu
  for (const p of s.pedestrians) {
    for (const v of movers) {
      const exit = exits.get(v.id)!;
      if (v.arm === p.crossingArm || exit.id === p.crossingArm) {
        edges.push({
          yielder: v.id,
          to: p.id,
          rules: [ctx.lightsMode === 'active' ? 'PED_TURNING_CONTROLLED' : 'PED_UNCONTROLLED'],
        });
      }
    }
  }

  // 4) Valovi prolaska
  const participants = [...movers.map((v) => v.id), ...s.pedestrians.map((p) => p.id)];
  const done = new Set<string>();
  const groups: string[][] = [];
  let remaining = participants.slice();
  while (remaining.length) {
    const ready = remaining.filter((id) =>
      edges.filter((e) => e.yielder === id).every((e) => done.has(e.to)),
    );
    if (!ready.length) return { status: 'deadlock', waiting: remaining, edges };
    groups.push(ready);
    if (ready.filter((id) => movers.some((v) => v.id === id)).length > 1) notes.add('NO_CONFLICT');
    ready.forEach((id) => done.add(id));
    remaining = remaining.filter((id) => !done.has(id));
  }
  return { status: 'ok', groups, stopped, edges, notes: [...notes] };
}

function validate(s: Situation): Ctx {
  const ix = s.intersection;
  const ids = [...s.vehicles.map((v) => v.id), ...s.pedestrians.map((p) => p.id)];
  if (new Set(ids).size !== ids.length) fail('Duplicirani identifikatori sudionika.');
  if (s.vehicles.length < 2) fail('Potrebna su barem dva vozila.');

  const exits = new Map<string, Arm>();
  for (const v of s.vehicles) {
    const from = armById(ix, v.arm);
    const exit = resolveExit(ix, v);
    if (!exit) fail(`Vozilo ${v.id}: ne postoji izlaz za smjer "${v.movement}".`);
    if (ix.type !== 'roundabout') {
      if (movementOf(from, exit) !== v.movement) fail(`Vozilo ${v.id}: smjer ne odgovara izlazu.`);
    }
    exits.set(v.id, exit);
    if (v.onBikeLane) {
      if (v.type !== 'bicikl' || v.movement !== 'straight' || !from.bikeLane)
        fail('Biciklistička traka: podržan je samo bicikl koji vozi ravno po postojećoj traci.');
    }
    if (isTram(v)) {
      if (!from.tramTrack || !exit.tramTrack) fail('Tramvaj mora voziti po tračnicama.');
    }
    if (EMERGENCY_TYPES.has(v.type) && !v.emergencySignals)
      fail('Interventno vozilo bez uključenih znakova – ne koristimo (zbunjujuće).');
  }
  // jedno vozilo po kraku (osim bicikla na biciklističkoj traci)
  const perArm = new Map<string, number>();
  for (const v of s.vehicles)
    if (!v.onBikeLane && !v.inRoundabout) perArm.set(v.arm, (perArm.get(v.arm) ?? 0) + 1);
  if ([...perArm.values()].some((n) => n > 1)) fail('Više vozila na istom kraku nije podržano.');

  const anyEmergency = s.vehicles.some(isEmergency);
  const anyTram = s.vehicles.some(isTram);
  const anyBikeLane = s.vehicles.some((v) => v.onBikeLane);
  if (s.vehicles.filter(isTram).length > 1) fail('Više tramvaja – međusobni odnos nije provjeren.');

  // Semafori
  const lit = ix.arms.filter((a) => a.light);
  let lightsMode: Ctx['lightsMode'] = 'none';
  if (lit.length) {
    if (lit.length !== ix.arms.length) fail('Semafor mora postojati na svim krakovima.');
    if (ix.type === 'roundabout') fail('Kružni tok sa semaforima nije podržan.');
    const flashing = lit.filter((a) => a.light === 'yellow_flashing').length;
    if (flashing === lit.length) lightsMode = 'flashing';
    else if (flashing === 0) lightsMode = 'active';
    else fail('Miješano žuto trepćuće i aktivni semafor.');
    if (lightsMode === 'active') {
      if (anyEmergency) fail('Interventno vozilo na semaforu – čl. 149. ne izuzima od čl. 59.; na provjeri.');
      if (anyTram) fail('Tramvaj na semaforiziranom raskrižju – nije podržano.');
      if (anyBikeLane) fail('Biciklistička traka na semaforu – nije podržano.');
      for (const a of ix.arms)
        for (const b of ix.arms)
          if (a !== b && a.light === 'green' && b.light === 'green' && sideOf(a, b) !== 'opposite')
            fail('Neispravan signalni plan: zeleno za krakove koji se križaju.');
    }
  }

  // Znakovi (vrijede kad nema aktivnog semafora)
  const sideArms = new Set<string>();
  if (lightsMode !== 'active') {
    for (const a of ix.arms) if (a.sign === 'B01' || a.sign === 'B02') sideArms.add(a.id);
    if (ix.type === 'roundabout') {
      if (sideArms.size !== ix.arms.length)
        fail('Kružni tok bez znaka B01 na svakom ulazu – zakon nema posebno pravilo; na provjeri.');
    } else if (sideArms.size) {
      const main = ix.arms.filter((a) => !sideArms.has(a.id));
      if (main.length < 2) fail('Cesta s prednošću mora imati barem dva kraka.');
      if (main.some((a) => a.sign !== 'none' && a.sign !== 'C06')) fail('Neispravni znakovi na glavnoj cesti.');
      if (ix.mainRoad) {
        const m = new Set(ix.mainRoad);
        if (main.length !== 2 || !main.every((a) => m.has(a.id)))
          fail('Dopunska ploča ne odgovara krakovima ceste s prednošću.');
      }
    } else {
      if (ix.arms.some((a) => a.sign === 'C06')) fail('Znak C06 bez sporednih cesta s B01/B02.');
      if (ix.mainRoad) fail('Dopunska ploča bez znakova.');
    }
  } else if (ix.mainRoad) {
    // ploča može postojati, ali je semafor ispred znakova – ne kombiniramo radi jasnoće
    fail('Dopunska ploča uz aktivni semafor – nije podržano.');
  }

  // Kružni tok
  if (ix.type === 'roundabout') {
    if (anyEmergency || anyTram || anyBikeLane || s.pedestrians.length)
      fail('Kružni tok podržan samo za obična vozila bez pješaka.');
    const entering = s.vehicles.filter((v) => !v.inRoundabout);
    for (const a of entering)
      for (const b of entering) {
        if (a === b) continue;
        const [st, en] = ringArc(ix, a);
        if (inOpenArc(entryPoint(armById(ix, b.arm)), st, en))
          fail('Dva vozila ulaze, a putanja jednoga prolazi ulazom drugoga – nije podržano.');
      }
    for (const v of s.vehicles) {
      const exit = exits.get(v.id)!;
      if (!v.inRoundabout && exit.id === v.arm) fail('Polukružno u kružnom toku nije podržano.');
    }
  } else if (s.vehicles.some((v) => v.inRoundabout)) fail('inRoundabout izvan kružnog toka.');

  // Pješaci
  for (const p of s.pedestrians) {
    const arm = armById(ix, p.crossingArm);
    if (!arm.crosswalk) fail('Pješaci izvan obilježenog prijelaza.');
    if (lightsMode === 'flashing') fail('Pješaci uz žuto trepćuće – nije podržano.');
    if (lightsMode === 'active' && arm.light !== 'red')
      fail('Pješaci prelaze krak koji ima zeleno za vozila – neispravno.');
    if (anyEmergency || anyTram) fail('Pješaci uz interventno vozilo/tramvaj – nije podržano.');
  }

  return { s, lightsMode, sideArms, exits, notes: new Set() };
}

function conflict(ctx: Ctx, a: Vehicle, b: Vehicle): boolean {
  const ix = ctx.s.intersection;
  if (ix.type === 'roundabout') {
    if (a.inRoundabout && b.inRoundabout) return false;
    const [ring, ent] = a.inRoundabout ? [a, b] : b.inRoundabout ? [b, a] : [null, null];
    if (!ring || !ent) return false; // dva ulazna – provjereno u validate()
    const [st, en] = ringArc(ix, ring);
    return inOpenArc(entryPoint(armById(ix, ent.arm)), st, en);
  }
  if (a.onBikeLane || b.onBikeLane) {
    if (a.onBikeLane && b.onBikeLane) return false;
    const [bike, other] = a.onBikeLane ? [a, b] : [b, a];
    const bikeArm = armById(ix, bike.arm);
    const otherArm = armById(ix, other.arm);
    if (other.arm === bike.arm) return other.movement === 'right';
    if (sideOf(bikeArm, otherArm) === 'opposite') return other.movement === 'left';
    fail('Bicikl na biciklističkoj traci i vozilo s poprečnog kraka – nije podržano.');
  }
  if (a.arm === b.arm) fail('Dva vozila s istog kraka.');
  const ea = ctx.exits.get(a.id)!;
  const eb = ctx.exits.get(b.id)!;
  if (ea.id === eb.id) return true;
  return chordsCross(
    entryPoint(armById(ix, a.arm)),
    exitPoint(ea),
    entryPoint(armById(ix, b.arm)),
    exitPoint(eb),
  );
}

function decidePair(ctx: Ctx, a: Vehicle, b: Vehicle): YieldEdge | null {
  const ix = ctx.s.intersection;
  const armA = armById(ix, a.arm);
  const armB = armById(ix, b.arm);

  if (!conflict(ctx, a, b)) {
    if (
      ix.type !== 'roundabout' &&
      !a.onBikeLane &&
      !b.onBikeLane &&
      sideOf(armA, armB) === 'opposite' &&
      a.movement === 'left' &&
      b.movement === 'left'
    )
      ctx.notes.add('LEFT_LEFT_PASS');
    return null;
  }
  const edge = (y: Vehicle, t: Vehicle, rules: RuleId[]): YieldEdge => ({ yielder: y.id, to: t.id, rules });

  // Kružni tok: B01 na ulazu – ulazno vozilo propušta vozilo u toku
  if (ix.type === 'roundabout') {
    return a.inRoundabout ? edge(b, a, ['ROUNDABOUT_B01']) : edge(a, b, ['ROUNDABOUT_B01']);
  }

  // Biciklistička traka (čl. 57/6)
  if (a.onBikeLane || b.onBikeLane) {
    const [bike, other] = a.onBikeLane ? [a, b] : [b, a];
    return edge(other, bike, other.movement === 'left' ? ['BIKE_LANE', 'LEFT_TURN'] : ['BIKE_LANE']);
  }

  // Interventna vozila (čl. 149/1, 152/1); međusobno vrijede opća pravila (149/4)
  const ea = isEmergency(a);
  const eb = isEmergency(b);
  if (ea !== eb) return ea ? edge(b, a, ['EMERGENCY']) : edge(a, b, ['EMERGENCY']);
  if (ea && eb) ctx.notes.add('EMERGENCY_MUTUAL');

  // Znakovi (B01/B02 vs. glavna cesta)
  if (ctx.sideArms.size) {
    const sa = ctx.sideArms.has(a.arm);
    const sb = ctx.sideArms.has(b.arm);
    if (sa !== sb) {
      const [y, t] = sa ? [a, b] : [b, a];
      const yArm = armById(ix, y.arm);
      const tArm = armById(ix, t.arm);
      const rules: RuleId[] = [yArm.sign === 'B02' ? 'SIGN_B02' : 'SIGN_B01'];
      if (tArm.sign === 'C06') rules.push('PRIORITY_ROAD');
      if (ix.mainRoad) rules.push('MAIN_ROAD_PLATE');
      return edge(y, t, rules);
    }
  }

  // Tramvaj (čl. 57/3) – znakovi su gore već odlučili ako su tramvaj i vozilo na cestama različite važnosti
  if (isTram(a) !== isTram(b)) return isTram(a) ? edge(b, a, ['TRAM']) : edge(a, b, ['TRAM']);

  const side = sideOf(armA, armB);
  if (side === 'opposite') {
    // čl. 57/2
    if (a.movement === 'left' && b.movement !== 'left') return edge(a, b, ['LEFT_TURN']);
    if (b.movement === 'left' && a.movement !== 'left') return edge(b, a, ['LEFT_TURN']);
    fail(`Sukob vozila iz suprotnih smjerova koji pravila ne rješavaju (${a.id}, ${b.id}).`);
  }
  // čl. 57/1 – desna strana
  return side === 'right' ? edge(a, b, ['RIGHT_HAND']) : edge(b, a, ['RIGHT_HAND']);
}
