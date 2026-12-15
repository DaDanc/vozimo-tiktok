/**
 * „Tko je kriv?“ – 3D prikaz (three.js preko @remotion/three). Svijet je isti kao u 2D (wx, wy u pikselima);
 * u 3D: x = (wx − 540)·S, z = −wy·S, y prema gore.
 */
import { useThree } from '@react-three/fiber';
import { ThreeCanvas } from '@remotion/three';
import { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { badgeColor, KrivOverlay, simTime } from './kriv-common';
import type { Arrow, Cam3D, KrivProps } from './kriv-types';
import { Logo, Subtitle, WorldDefs } from './PratiFrame';
import { actorAt, blinkAt, frameToWorld, worldAt } from './prati-motion';
import type { Actor, Feature, Frame, Pt } from './prati-types';
import { H, ROAD_C, W } from './prati-types';

const S = 0.01;
const X = (wx: number) => (wx - ROAD_C) * S;
const Zc = (wy: number) => -wy * S;
const hash = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};
const smooth = (u: number) => u * u * (3 - 2 * u);

function camAt(keys: Cam3D[], t: number): Cam3D {
  if (t <= keys[0]!.t) return keys[0]!;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]!;
    const b = keys[i]!;
    if (t <= b.t) {
      const u = smooth((t - a.t) / (b.t - a.t || 1));
      const l = (p: number[], q: number[]) => p.map((v, k) => v + (q[k]! - v) * u) as [number, number, number];
      return { t, pos: l(a.pos, b.pos), target: l(a.target, b.target) };
    }
  }
  return keys[keys.length - 1]!;
}
/** cam3d koristi (wx, visina, wy) u pikselima */
const toV = (p: [number, number, number]) => new THREE.Vector3(X(p[0]), p[1] * S, Zc(p[2]));

const CameraRig: React.FC<{ c: Cam3D; shake: number }> = ({ c, shake }) => {
  const { camera } = useThree();
  useLayoutEffect(() => {
    const p = toV(c.pos);
    camera.position.set(p.x + shake * 0.06, p.y + shake * 0.04, p.z);
    camera.lookAt(toV(c.target));
    (camera as THREE.PerspectiveCamera).fov = 50;
    camera.updateProjectionMatrix();
  });
  return null;
};

// ---------------------------------------------------------------- statični svijet
const Road: React.FC<{ f: Frame; s0: number; s1: number }> = ({ f, s0, s1 }) => {
  const len = (s1 - s0) * S;
  const mid = frameToWorld(f, ROAD_C, (s0 + s1) / 2);
  const rot = (-f.a * Math.PI) / 180;
  const dashes = [];
  for (let s = Math.ceil(s0 / 125) * 125; s < s1; s += 125) dashes.push(s);
  return (
    <group position={[X(mid[0]), 0, Zc(mid[1])]} rotation={[0, rot, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <planeGeometry args={[5.2, len]} />
        <meshStandardMaterial color="#b9c3d0" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <planeGeometry args={[2.8, len]} />
        <meshStandardMaterial color="#2f3540" roughness={0.95} />
      </mesh>
      {[-1.33, 1.33].map((x) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.016, 0]}>
          <planeGeometry args={[0.05, len]} />
          <meshBasicMaterial color="#e5e7eb" />
        </mesh>
      ))}
      {dashes.map((s) => (
        <mesh key={s} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, -((s - (s0 + s1) / 2) * S)]}>
          <planeGeometry args={[0.09, 0.7]} />
          <meshBasicMaterial color="#f8fafc" />
        </mesh>
      ))}
    </group>
  );
};

const RoundaboutMesh: React.FC<{ c: Pt; r: number; lanes?: number }> = ({ c, r, lanes }) => {
  const R = r * S;
  const isl = (lanes === 2 ? 178 : 158) * S;
  const div = ((r + 170) / 2) * S;
  const dash = [];
  for (let a = 0; a < 360; a += 360 / Math.round((2 * Math.PI * div) / 1.15)) dash.push(a);
  return (
    <group position={[X(c[0]), 0, Zc(c[1])]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[R + 1.15, 96]} />
        <meshStandardMaterial color="#b9c3d0" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <circleGeometry args={[R, 96]} />
        <meshStandardMaterial color="#2f3540" roughness={0.95} />
      </mesh>
      {lanes === 2 &&
        dash.map((a) => (
          <mesh key={a} rotation={[-Math.PI / 2, 0, (-a * Math.PI) / 180]} position={[Math.cos((a * Math.PI) / 180) * div, 0.03, -Math.sin((a * Math.PI) / 180) * div]}>
            <planeGeometry args={[0.7, 0.09]} />
            <meshBasicMaterial color="#f8fafc" />
          </mesh>
        ))}
      <mesh position={[0, 0.09, 0]}>
        <cylinderGeometry args={[isl, isl, 0.18, 64]} />
        <meshStandardMaterial color="#d4d9e0" />
      </mesh>
      <mesh position={[0, 0.19, 0]}>
        <cylinderGeometry args={[isl - 0.1, isl - 0.1, 0.04, 64]} />
        <meshStandardMaterial color="#3f7d45" />
      </mesh>
      {[
        [0, 0, 0.75],
        [-0.55, 0.3, 0.45],
        [0.6, -0.35, 0.5],
        [0.3, 0.7, 0.4],
      ].map(([x, z, s], i) => (
        <Tree key={i} x={x!} z={z!} s={s!} />
      ))}
    </group>
  );
};

const Tree: React.FC<{ x: number; z: number; s: number }> = ({ x, z, s }) => (
  <group position={[x, 0.2, z]} scale={s}>
    <mesh position={[0, 0.5, 0]}>
      <cylinderGeometry args={[0.08, 0.1, 1, 8]} />
      <meshStandardMaterial color="#5b4636" />
    </mesh>
    <mesh position={[0, 1.25, 0]}>
      <sphereGeometry args={[0.6, 14, 12]} />
      <meshStandardMaterial color="#2f7d4a" roughness={1} />
    </mesh>
  </group>
);

/** Zgrade na mreži, samo gdje nema ceste ni kružnog toka. */
const Buildings: React.FC<{ p: KrivProps }> = ({ p }) => {
  const items = useMemo(() => {
    const rects: [number, number, number, number][] = [];
    const circles: [number, number, number][] = [];
    for (const f of p.features) {
      const fr = p.frames[f.frame ?? 0]!;
      if (f.type === 'road') {
        const q = [frameToWorld(fr, ROAD_C - 290, f.s0), frameToWorld(fr, ROAD_C + 290, f.s1)];
        rects.push([Math.min(q[0]![0], q[1]![0]), Math.min(q[0]![1], q[1]![1]), Math.max(q[0]![0], q[1]![0]), Math.max(q[0]![1], q[1]![1])]);
      }
      if (f.type === 'roundabout') {
        const c = frameToWorld(fr, ROAD_C, f.s);
        circles.push([c[0], c[1], f.r + 200]);
      }
    }
    const out: { x: number; y: number; w: number; d: number; h: number; col: string; tree: boolean }[] = [];
    const step = 420;
    const cols = ['#c9b79c', '#a0522d', '#d6d3d1', '#94a3b8', '#e7d5b0', '#b45309', '#cbd5e1'];
    for (let i = -7; i <= 7; i++)
      for (let j = -7; j <= 7; j++) {
        const x0 = ROAD_C + i * step + 40;
        const y0 = j * step + 40;
        const x1 = x0 + step - 80;
        const y1 = y0 + step - 80;
        const hit =
          rects.some(([a, b, c, d]) => x1 > a && x0 < c && y1 > b && y0 < d) ||
          circles.some(([cx, cy, r]) => Math.hypot(Math.max(x0, Math.min(cx, x1)) - cx, Math.max(y0, Math.min(cy, y1)) - cy) < r);
        const r = hash(i * 31 + j * 17);
        if (hit) continue;
        out.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, d: y1 - y0, h: 300 + r * 1100, col: cols[Math.floor(r * cols.length)]!, tree: r > 0.7 });
      }
    return out;
  }, [p]);
  return (
    <group>
      {items.map((b, i) =>
        b.tree ? (
          <Tree key={i} x={X(b.x)} z={Zc(b.y)} s={1.2} />
        ) : (
          <group key={i} position={[X(b.x), (b.h * S) / 2, Zc(b.y)]}>
            <mesh>
              <boxGeometry args={[b.w * S, b.h * S, b.d * S]} />
              <meshStandardMaterial color={b.col} roughness={0.9} />
            </mesh>
            {/* prozori: tamne trake po katovima */}
            {Array.from({ length: Math.floor(b.h / 120) }, (_, k) => (
              <mesh key={k} position={[0, -(b.h * S) / 2 + 0.7 + k * 1.2, 0]}>
                <boxGeometry args={[b.w * S + 0.02, 0.35, b.d * S + 0.02]} />
                <meshStandardMaterial color="#334155" roughness={0.3} metalness={0.4} />
              </mesh>
            ))}
          </group>
        ),
      )}
    </group>
  );
};

// ---------------------------------------------------------------- auti
const Car: React.FC<{ a: Actor; t: number; frames: Frame[] }> = ({ a, t, frames }) => {
  const w = worldAt(a, t, frames);
  const st = actorAt(a, t);
  const prev = actorAt(a, t - 0.06);
  const braking = Math.abs(st.v) < Math.abs(prev.v) - 2 || Math.abs(st.v) < 1;
  const blink = blinkAt(a, t);
  const on = blink && Math.floor(t / 0.33) % 2 === 0;
  const L = a.len * S;
  const Wd = a.wid * S;
  const isBmw = a.model === 'bmw';
  return (
    <group position={[X(w.x), 0, Zc(w.y)]} rotation={[0, (-w.heading * Math.PI) / 180, 0]}>
      {/* sjena */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]}>
        <planeGeometry args={[Wd * 1.15, L * 1.05]} />
        <meshBasicMaterial color="#000" transparent opacity={0.35} />
      </mesh>
      {/* karoserija */}
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[Wd, 0.32, L]} />
        <meshStandardMaterial color={a.color} metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.58, 0.08]}>
        <boxGeometry args={[Wd * 0.86, 0.26, L * 0.5]} />
        <meshStandardMaterial color="#111827" metalness={0.6} roughness={0.15} />
      </mesh>
      <mesh position={[0, 0.72, 0.1]}>
        <boxGeometry args={[Wd * 0.8, 0.03, L * 0.38]} />
        <meshStandardMaterial color={a.color} metalness={0.5} roughness={0.35} />
      </mesh>
      {/* kotači */}
      {[
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].map(([sx, sz], i) => (
        <mesh key={i} position={[(sx! * Wd) / 2, 0.17, (sz! * L) / 3.1]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.17, 0.17, 0.14, 16]} />
          <meshStandardMaterial color="#111" />
        </mesh>
      ))}
      {/* prednja svjetla (BMW okrugla, Audi trake) i maska */}
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[(sx * Wd) / 3, 0.34, -L / 2 - 0.005]}>
          {isBmw ? <circleGeometry args={[0.07, 16]} /> : <planeGeometry args={[0.22, 0.05]} />}
          <meshBasicMaterial color="#fffbe6" side={THREE.DoubleSide} />
        </mesh>
      ))}
      <mesh position={[0, 0.3, -L / 2 - 0.004]}>
        <planeGeometry args={isBmw ? [0.22, 0.1] : [0.34, 0.16]} />
        <meshBasicMaterial color="#0b0b0b" side={THREE.DoubleSide} />
      </mesh>
      {/* stražnja svjetla */}
      <mesh position={[0, 0.36, L / 2 + 0.005]}>
        <planeGeometry args={[isBmw ? Wd * 0.9 : Wd * 0.94, 0.06]} />
        <meshBasicMaterial color={braking ? '#ff2a2a' : '#7f1d1d'} side={THREE.DoubleSide} />
      </mesh>
      {/* žmigavci */}
      {on &&
        [
          [-1, -1],
          [-1, 1],
          [1, -1],
          [1, 1],
        ]
          .filter(([sx]) => (blink === 'both' ? true : blink === 'left' ? sx! < 0 : sx! > 0))
          .map(([sx, sz], i) => (
            <mesh key={i} position={[(sx! * Wd) / 2 + sx! * 0.01, 0.36, (sz! * L) / 2.05]}>
              <sphereGeometry args={[0.07, 10, 8]} />
              <meshBasicMaterial color="#fb923c" />
            </mesh>
          ))}
    </group>
  );
};

// ---------------------------------------------------------------- strelice na cesti
const ArrowRibbon: React.FC<{ a: Arrow; t: number }> = ({ a, t }) => {
  const geo = useMemo(() => {
    const pts = a.pts.map((p) => new THREE.Vector2(X(p[0]), Zc(p[1])));
    const half = 0.17;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!;
      const q = pts[Math.min(i + 1, pts.length - 1)]!;
      const o = pts[Math.max(i - 1, 0)]!;
      const d = new THREE.Vector2(q.x - o.x, q.y - o.y).normalize();
      const n = new THREE.Vector2(-d.y, d.x);
      pos.push(p.x + n.x * half, 0.06, p.y + n.y * half, p.x - n.x * half, 0.06, p.y - n.y * half);
      if (i < pts.length - 1 && (!a.dashed || i % 6 < 4)) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    }
    // vrh strelice
    const L = pts[pts.length - 1]!;
    const P = pts[pts.length - 2]!;
    const d = new THREE.Vector2(L.x - P.x, L.y - P.y).normalize();
    const n = new THREE.Vector2(-d.y, d.x);
    const b = pos.length / 3;
    pos.push(L.x + n.x * 0.42, 0.06, L.y + n.y * 0.42, L.x - n.x * 0.42, 0.06, L.y - n.y * 0.42, L.x + d.x * 0.55, 0.06, L.y + d.y * 0.55);
    idx.push(b, b + 1, b + 2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    return { g, tris: idx.length, headStart: idx.length - 3 };
  }, [a]);
  if (t < a.from || t > a.to) return null;
  const k = Math.min(1, (t - a.from) / 0.8);
  geo.g.setDrawRange(0, k >= 1 ? geo.tris : Math.floor((geo.headStart * k) / 6) * 6);
  return (
    <mesh geometry={geo.g}>
      <meshBasicMaterial color={a.color === 'green' ? '#22c55e' : '#ef4444'} transparent opacity={0.9} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  );
};

// ---------------------------------------------------------------- kadar
export const Kriv3D: React.FC<{ p: KrivProps; t: number; font: string; logoFont?: string; pop: (s: number) => number }> = ({ p, t, font, logoFont, pop }) => {
  const sim = simTime(p.timeMap, t);
  const c = camAt(p.cam3d, t);
  const dc = t - p.crashAt;
  const shake = dc > 0 && dc < 0.5 ? (1 - dc / 0.5) * Math.sin(t * 80) * 3 : 0;
  const rewinding = t >= p.rewind[0] && t < p.rewind[1];
  const roads = p.features.filter((f): f is Extract<Feature, { type: 'road' }> & { frame?: number } => f.type === 'road');
  const rb = p.features.filter((f) => f.type === 'roundabout') as (Extract<Feature, { type: 'roundabout' }> & { frame?: number })[];
  // projekcija za oznake iznad auta
  const proj = useMemo(() => new THREE.PerspectiveCamera(50, W / H, 0.1, 500), []);
  const p3 = toV(c.pos);
  proj.position.copy(p3);
  proj.lookAt(toV(c.target));
  proj.updateMatrixWorld();
  proj.updateProjectionMatrix();
  const project = (wx: number, wy: number): Pt => {
    const v = new THREE.Vector3(X(wx), 1.2, Zc(wy)).project(proj);
    return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H];
  };
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#9cc8f0' }}>
      <div style={{ position: 'absolute', inset: 0, filter: rewinding ? 'blur(3px) saturate(0.6)' : undefined }}>
        <ThreeCanvas width={W} height={H} camera={{ fov: 50, near: 0.1, far: 500 }}>
          <color attach="background" args={['#a9d1f5']} />
          <fog attach="fog" args={['#a9d1f5', 30, 90]} />
          <hemisphereLight args={['#dbeafe', '#3f6212', 0.8]} />
          <directionalLight position={[20, 40, 10]} intensity={1.6} color="#fff7e6" />
          <ambientLight intensity={0.35} />
          <CameraRig c={c} shake={shake} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
            <planeGeometry args={[300, 300]} />
            <meshStandardMaterial color="#4d7c3a" roughness={1} />
          </mesh>
          {roads.map((r, i) => (
            <Road key={i} f={p.frames[r.frame ?? 0]!} s0={r.s0} s1={r.s1} />
          ))}
          {rb.map((f, i) => (
            <RoundaboutMesh key={i} c={frameToWorld(p.frames[f.frame ?? 0]!, ROAD_C, f.s)} r={f.r} lanes={f.lanes} />
          ))}
          <Buildings p={p} />
          {p.arrows.map((a, i) => (
            <ArrowRibbon key={i} a={a} t={t} />
          ))}
          {p.actors.map((a) => (
            <Car key={a.id} a={a} t={sim} frames={p.frames} />
          ))}
          {dc > 0 && dc < 0.6 && (() => {
            const b = worldAt(p.actors[1]!, sim, p.frames);
            return <pointLight position={[X(b.x), 1.2, Zc(b.y)]} intensity={40 * (1 - dc / 0.6)} distance={8} color="#fde68a" />;
          })()}
        </ThreeCanvas>
      </div>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0, fontFamily: font }}>
        <WorldDefs />
        {p.badges.map((b, i) => {
          if (t < b.from || t > b.to) return null;
          const big = b.text === '?';
          const [x, y] = b.at ? project(b.at[0], b.at[1]) : [W / 2, 760];
          const fs = big ? 200 : 70;
          const w = big ? 220 : Math.max(220, b.text.length * 44 + 70);
          const { bg, fg } = badgeColor(b.color);
          return (
            <g key={i} transform={`translate(${x}, ${y - (b.at && !big ? 140 : 0)}) rotate(-3) scale(${pop(b.from)})`}>
              <rect x={-w / 2} y={-(fs * 0.8)} width={w} height={fs * 1.25} rx={22} fill={bg} filter="url(#sh)" />
              <text y={fs * 0.32} fontSize={fs} fontWeight={800} fill={fg} textAnchor="middle">
                {b.text}
              </text>
            </g>
          );
        })}
        <KrivOverlay p={p} t={t} font={font} logoFont={logoFont} pop={pop} rewinding={rewinding} LogoEl={Logo} SubtitleEl={Subtitle} />
      </svg>
    </div>
  );
};
