'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import styles from './learning-backdrop.module.css';

export type BackdropItem =
  | { kind: 'math'; html: string } // KaTeX HTML rendered on the server
  | { kind: 'term'; text: string };

interface Slot { x: number; y: number; depth: number; dur: number; delay: number }

// Percent positions inside the photo. The bottom-left corner is kept free for the typed quotes.
const SLOTS: Slot[] = [
  { x: 6,  y: 12, depth: 1,    dur: 19, delay: -3 },
  { x: 36, y: 14, depth: 0.55, dur: 23, delay: -11 },
  { x: 62, y: 8,  depth: 0.9,  dur: 21, delay: -7 },
  { x: 24, y: 28, depth: 0.35, dur: 27, delay: -15 },
  { x: 52, y: 27, depth: 0.35, dur: 25, delay: -2 },
  { x: 72, y: 39, depth: 0.55, dur: 22, delay: -17 },
  { x: 4,  y: 27, depth: 0.6,  dur: 24, delay: -9 },
  { x: 54, y: 40, depth: 0.35, dur: 28, delay: -20 },
  { x: 46, y: 64, depth: 0.4,  dur: 26, delay: -13 },
  { x: 88, y: 55, depth: 1,    dur: 20, delay: -5 },
  { x: 44, y: 74, depth: 0.9,  dur: 22, delay: -14 },
  { x: 44, y: 44, depth: 0.4,  dur: 26, delay: -8 },
];

const vars = (v: Record<string, string | number>) => v as CSSProperties;

function slotStyle(s: Slot): CSSProperties {
  const near = (s.depth - 0.35) / 0.65; // 0 = far, 1 = near
  return vars({
    ...(s.x > 60 ? { right: `${100 - s.x}%` } : { left: `${s.x}%` }),
    top: `${s.y}%`,
    '--shift': Math.round(s.depth * 26),
    '--dur': `${s.dur}s`,
    '--delay': `${s.delay}s`,
    '--size': `${Math.round(15 + near * 13)}px`,
    '--o': (0.4 + near * 0.5).toFixed(2),
    '--blur': `${((1 - near) * 1.4).toFixed(1)}px`,
  });
}

function FloatingItem({ slot, first, items, takeNext }: {
  slot: Slot; first: number; items: BackdropItem[]; takeNext: () => number;
}) {
  const [index, setIndex] = useState(first);
  const item = items[index % items.length];
  return (
    <div className={styles.slot} style={slotStyle(slot)}>
      <div
        className={styles.float}
        // Swap to the next formula while this one is invisible between cycles
        onAnimationIteration={e => { if (e.target === e.currentTarget) setIndex(takeNext()); }}
      >
        <div className={styles.sway}>
          {item.kind === 'math'
            ? <span dangerouslySetInnerHTML={{ __html: item.html }} />
            : <span className={styles.term}>{item.text}</span>}
        </div>
      </div>
    </div>
  );
}

/** Calls `tick` every frame while its layout (desktop, or mobile) is shown and motion is allowed. Returns cleanup. */
function runFrames(tick: (now: number) => void, mobile = false): () => void {
  const desktop = window.matchMedia('(min-width: 1024px)');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  const loop = (now: number) => {
    tick(now);
    frame = requestAnimationFrame(loop);
  };
  const sync = () => {
    cancelAnimationFrame(frame);
    if (desktop.matches !== mobile && !calm.matches) frame = requestAnimationFrame(loop);
  };
  sync();
  desktop.addEventListener('change', sync);
  calm.addEventListener('change', sync);
  return () => {
    cancelAnimationFrame(frame);
    desktop.removeEventListener('change', sync);
    calm.removeEventListener('change', sync);
  };
}

const ORBIT = 'M10 60a50 18 0 1 0 100 0a50 18 0 1 0 -100 0';

const ORBITS = 8;
const circlePath = (radius: number) => `M${60 + radius} 60a${radius} ${radius} 0 1 0 ${-2 * radius} 0a${radius} ${radius} 0 1 0 ${2 * radius} 0`;
const PLANETS = [{ orbit: 18, size: 2.4, dur: 3 }, { orbit: 32, size: 3.4, dur: 5.5 }, { orbit: 48, size: 2.8, dur: 9 }];

function AtomModel() {
  return (
    <>
      <circle className={styles.solid} cx="60" cy="60" r="5" />
      {Array.from({ length: ORBITS }, (_, i) => (
        <g key={i} transform={`rotate(${(i * 180) / ORBITS} 60 60)`}>
          <path className={styles.faint} strokeWidth="1" d={ORBIT} />
          <circle
            className={`${styles.solid} ${styles.electron}`}
            r="2.6"
            style={vars({ offsetPath: `path('${ORBIT}')`, '--dur': `${3.2 + (i % 4) * 0.7}s`, '--delay': `${-i * 0.9}s` })}
          />
        </g>
      ))}
    </>
  );
}

function WaterMolecule() {
  const letter = { fontFamily: 'inherit', fontStyle: 'normal', fontWeight: 600, fontSize: '13px' } as const;
  return (
    <g className={styles.wobble}>
      <path d="M49 62L33 80M71 62L87 80" />
      <circle cx="60" cy="50" r="17" />
      <circle cx="26" cy="88" r="11" />
      <circle cx="94" cy="88" r="11" />
      <text x="60" y="55" textAnchor="middle" style={letter}>O</text>
      <text x="26" y="93" textAnchor="middle" style={letter}>H</text>
      <text x="94" y="93" textAnchor="middle" style={letter}>H</text>
    </g>
  );
}

function SolarSystem() {
  return (
    <>
      <circle className={styles.solid} cx="60" cy="60" r="7" />
      {PLANETS.map((planet, i) => (
        <g key={planet.orbit}>
          <path className={styles.faint} strokeWidth="1" d={circlePath(planet.orbit)} />
          <circle
            className={`${styles.solid} ${styles.electron}`}
            r={planet.size}
            style={vars({ offsetPath: `path('${circlePath(planet.orbit)}')`, '--dur': `${planet.dur}s`, '--delay': `${-i * 1.7}s` })}
          />
        </g>
      ))}
    </>
  );
}

const SCIENCE = [AtomModel, WaterMolecule, SolarSystem];

/** One spot that takes turns: atom, water molecule, solar system. */
function ScienceCycler({ size = 124, style = { right: '6%', top: '14%', '--shift': 16 } }: { size?: number; style?: Record<string, string | number> }) {
  const [index, setIndex] = useState(0);
  const Model = SCIENCE[index % SCIENCE.length];
  return (
    <svg className={styles.sketch} style={vars({ ...style, '--cycle': '9s' })} width={size} height={size} viewBox="0 0 120 120">
      {/* Orbiting dots loop too and their events bubble: only count this group's own cycle */}
      <g className={styles.fadeCycle} onAnimationIteration={e => { if (e.target === e.currentTarget) setIndex(i => i + 1); }}>
        <Model />
      </g>
    </svg>
  );
}

interface Shape {
  name: { id: string; en: string };
  outline: string;
  guide?: string; // height, radius or diagonals, drawn dashed after the outline
  labels?: [string, number, number][];
}

// viewBox 0 0 160 120
const SHAPES: Shape[] = [
  { name: { id: 'Segitiga siku-siku', en: 'Right-angled triangle' }, outline: 'M20 100H140V20Z', guide: 'M128 100V88H140', labels: [['a', 76, 115], ['b', 147, 64], ['c', 66, 54]] },
  { name: { id: 'Persegi', en: 'Square' }, outline: 'M40 15H125V100H40Z', labels: [['s', 79, 114], ['s', 131, 62]] },
  { name: { id: 'Lingkaran', en: 'Circle' }, outline: 'M128 58a48 48 0 1 1-96 0a48 48 0 1 1 96 0', guide: 'M80 58H128', labels: [['r', 100, 52]] },
  { name: { id: 'Jajargenjang', en: 'Parallelogram' }, outline: 'M45 20H150L115 100H10Z', guide: 'M45 20V100', labels: [['a', 60, 114], ['t', 50, 64]] },
  { name: { id: 'Persegi panjang', en: 'Rectangle' }, outline: 'M12 25H148V98H12Z', labels: [['p', 76, 113], ['l', 152, 66]] },
  { name: { id: 'Trapesium', en: 'Trapezium' }, outline: 'M50 22H112L150 100H10Z', guide: 'M50 22V100', labels: [['a', 77, 16], ['b', 76, 114], ['t', 55, 66]] },
  { name: { id: 'Belah ketupat', en: 'Rhombus' }, outline: 'M80 8L142 58L80 108L18 58Z', guide: 'M18 58H142M80 8V108', labels: [['d₁', 102, 52], ['d₂', 84, 88]] },
  { name: { id: 'Segitiga sama sisi', en: 'Equilateral triangle' }, outline: 'M80 10L138 104H22Z', guide: 'M80 10V104', labels: [['s', 114, 54], ['t', 85, 70]] },
  { name: { id: 'Layang-layang', en: 'Kite' }, outline: 'M80 6L126 46L80 110L34 46Z', guide: 'M34 46H126M80 6V110', labels: [['d₁', 98, 40], ['d₂', 84, 82]] },
  { name: { id: 'Segi lima', en: 'Pentagon' }, outline: 'M80 8L129.5 44L110.6 102H49.4L30.5 44Z' },
  { name: { id: 'Segi enam', en: 'Hexagon' }, outline: 'M132 58L106 103H54L28 58L54 13H106Z', guide: 'M28 58H132', labels: [['d', 76, 52]] },
  { name: { id: 'Setengah lingkaran', en: 'Semicircle' }, outline: 'M20 90H140A60 60 0 0 0 20 90Z', guide: 'M80 90V30', labels: [['r', 85, 64]] },
];

/** Draws one 2D shape after another: outline, guide lines, labels, name, then the next shape. */
function ShapeCycler({ start, phase, locale, className, style }: {
  start: number; phase: number; locale: 'id' | 'en'; className?: string; style: Record<string, string | number>;
}) {
  const [index, setIndex] = useState(start);
  const shape = SHAPES[index % SHAPES.length];
  return (
    <svg
      className={`${styles.sketch} ${className ?? ''}`}
      style={vars({ ...style, '--cycle': '10s', '--phase': `${phase}s` })}
      width="132"
      height="116"
      viewBox="0 0 160 140"
    >
      <path className={styles.area} d={shape.outline} />
      <path
        className={styles.draw}
        pathLength={1}
        d={shape.outline}
        // Swap shapes while the sketch is fully faded out
        onAnimationIteration={() => setIndex(i => i + 1)}
      />
      {shape.guide && <path className={`${styles.drawLate} ${styles.faint} ${styles.dashed}`} d={shape.guide} />}
      <g className={styles.afterDraw}>
        {shape.labels?.map(([label, x, y]) => <text key={`${label}${x}`} x={x} y={y}>{label}</text>)}
        <text className={styles.shapeName} x="80" y="134" textAnchor="middle">{shape.name[locale]}</text>
      </g>
    </svg>
  );
}

function FractionPie() {
  return (
    <svg className={styles.sketch} style={vars({ left: '36%', top: '44%', '--shift': 9 })} width="150" height="70" viewBox="0 0 150 70">
      <circle cx="35" cy="35" r="32" />
      <circle className={styles.pie} cx="35" cy="35" r="16" transform="rotate(-90 35 35)" />
      {['¼', '½', '¾'].map((label, i) => (
        <text key={label} className={styles.pieLabel} style={vars({ '--d': `${i * 3}s`, fontStyle: 'normal', fontSize: '17px' })} x={84 + i * 24} y="41">
          {label}
        </text>
      ))}
    </svg>
  );
}

// Unit circle whose rotating radius traces a travelling wave, cycling through the six trig functions
const PH = { cx: 46, cy: 55, r: 36, x0: 104, x1: 292, k: 28, limit: 50 };
const TRIG: { label: string; f: (a: number) => number; scale: number }[] = [
  { label: 'sin', f: Math.sin, scale: 36 },
  { label: 'cos', f: Math.cos, scale: 36 },
  { label: 'tan', f: Math.tan, scale: 16 },
  { label: 'cosec', f: a => 1 / Math.sin(a), scale: 16 },
  { label: 'sec', f: a => 1 / Math.cos(a), scale: 16 },
  { label: 'cot', f: a => 1 / Math.tan(a), scale: 16 },
];

function phasor(t: number, fn: (typeof TRIG)[number]) {
  const px = PH.cx + PH.r * Math.cos(t);
  const py = PH.cy - PH.r * Math.sin(t);
  let wave = '';
  let pen = false; // lifted wherever the curve shoots off toward an asymptote
  let previous = 0;
  for (let x = PH.x0; x <= PH.x1; x += 2) {
    const dy = fn.scale * fn.f(t - (x - PH.x0) / PH.k);
    const visible: boolean = Math.abs(dy) <= PH.limit && !(pen && Math.abs(dy - previous) > PH.limit);
    if (visible) wave += `${pen ? 'L' : 'M'}${x} ${(PH.cy - dy).toFixed(1)}`;
    pen = visible;
    previous = dy;
  }
  const head = fn.scale * fn.f(t);
  return {
    px: px.toFixed(1),
    py: py.toFixed(1),
    wave,
    headY: (PH.cy - Math.max(-PH.limit, Math.min(PH.limit, head))).toFixed(1),
    headOn: Math.abs(head) <= PH.limit ? '1' : '0',
  };
}

function Phasor() {
  const [index, setIndex] = useState(0);
  const fn = TRIG[index % TRIG.length];
  const radius = useRef<SVGLineElement>(null);
  const dot = useRef<SVGCircleElement>(null);
  const head = useRef<SVGCircleElement>(null);
  const wave = useRef<SVGPathElement>(null);
  const still = phasor(0.9, fn);

  useEffect(() => runFrames(now => {
    const p = phasor(now / 900, fn);
    radius.current?.setAttribute('x2', p.px);
    radius.current?.setAttribute('y2', p.py);
    dot.current?.setAttribute('cx', p.px);
    dot.current?.setAttribute('cy', p.py);
    head.current?.setAttribute('cy', p.headY);
    head.current?.setAttribute('opacity', p.headOn);
    wave.current?.setAttribute('d', p.wave);
  }), [fn]);

  return (
    <svg className={styles.sketch} style={vars({ left: '50%', bottom: '5%', '--shift': 14, '--cycle': '8s' })} width="300" height="122" viewBox="0 -6 300 122">
      <circle className={styles.faint} cx={PH.cx} cy={PH.cy} r={PH.r} />
      <path className={styles.faint} d={`M${PH.cx - PH.r - 6} ${PH.cy}H${PH.x1}M${PH.cx} ${PH.cy - PH.r - 6}V${PH.cy + PH.r + 6}`} />
      <line ref={radius} x1={PH.cx} y1={PH.cy} x2={still.px} y2={still.py} />
      <circle ref={dot} className={styles.solid} cx={still.px} cy={still.py} r="3.5" />
      <text x={PH.cx + 7} y={PH.cy - 5}>θ</text>
      {/* Swap to the next function while the curve is faded out */}
      <g className={styles.fadeCycle} onAnimationIteration={() => setIndex(i => i + 1)}>
        <path ref={wave} d={still.wave} />
        <circle ref={head} className={styles.solid} cx={PH.x0} cy={still.headY} opacity={still.headOn} r="3" />
        <text x={PH.x1} y="4" textAnchor="end">y = {fn.label} θ</text>
      </g>
    </svg>
  );
}

// ── 3D solids: rotating wireframes ──────────────────────────────────────────
type P3 = [number, number, number];
interface Solid { name: { id: string; en: string }; lines: P3[][] }

const ring = (y: number, radius: number, n = 28): P3[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [radius * Math.cos(a), y, radius * Math.sin(a)] as P3;
  });
const meridian = (turn: number, n = 28): P3[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [Math.cos(a) * Math.cos(turn), Math.sin(a), Math.cos(a) * Math.sin(turn)] as P3;
  });
function box(w: number, h: number, d: number): P3[][] {
  const top: P3[] = [[-w, -h, -d], [w, -h, -d], [w, -h, d], [-w, -h, d], [-w, -h, -d]];
  const bottom = top.map(([x, , z]) => [x, h, z] as P3);
  return [top, bottom, ...top.slice(0, 4).map((p, i) => [p, bottom[i]])];
}
function prism(sides: number, radius: number, h: number, apex: boolean): P3[][] {
  const base = ring(h, radius, sides);
  if (apex) return [base, ...base.slice(0, sides).map(p => [p, [0, -h, 0] as P3])];
  const top = ring(-h, radius, sides);
  return [base, top, ...base.slice(0, sides).map((p, i) => [p, top[i]])];
}

const SOLIDS: Solid[] = [
  { name: { id: 'Kubus', en: 'Cube' }, lines: box(0.8, 0.8, 0.8) },
  { name: { id: 'Limas segi empat', en: 'Square pyramid' }, lines: prism(4, 1.1, 0.85, true) },
  { name: { id: 'Tabung', en: 'Cylinder' }, lines: [ring(0.9, 0.75), ring(-0.9, 0.75), ...prism(8, 0.75, 0.9, false).slice(2)] },
  { name: { id: 'Balok', en: 'Cuboid' }, lines: box(1.15, 0.6, 0.7) },
  { name: { id: 'Kerucut', en: 'Cone' }, lines: [ring(0.85, 0.85), ...prism(8, 0.85, 0.85, true).slice(1)] },
  { name: { id: 'Prisma segitiga', en: 'Triangular prism' }, lines: prism(3, 0.95, 0.9, false) },
  { name: { id: 'Bola', en: 'Sphere' }, lines: [ring(0, 1), ring(-0.6, 0.8), ring(0.6, 0.8), meridian(0), meridian(Math.PI / 3), meridian((2 * Math.PI) / 3)] },
  { name: { id: 'Limas segitiga', en: 'Tetrahedron' }, lines: prism(3, 1.05, 0.8, true) },
  { name: { id: 'Prisma segi enam', en: 'Hexagonal prism' }, lines: prism(6, 0.85, 0.85, false) },
  { name: { id: 'Oktahedron', en: 'Octahedron' }, lines: [ring(0, 1, 4), ...ring(0, 1, 4).slice(0, 4).flatMap(p => [[p, [0, -1.15, 0] as P3], [p, [0, 1.15, 0] as P3]])] },
];

/** Spin around the vertical axis, tilt toward the viewer, then project with mild perspective. */
function projectSolid(solid: Solid, spin: number): string {
  const [cs, sn] = [Math.cos(spin), Math.sin(spin)];
  const [ct, st] = [Math.cos(0.42), Math.sin(0.42)];
  let d = '';
  for (const line of solid.lines) {
    line.forEach(([x, y, z], i) => {
      const x1 = x * cs + z * sn;
      const z1 = z * cs - x * sn;
      const y1 = y * ct - z1 * st;
      const scale = 150 / (4 + y * st + z1 * ct);
      d += `${i ? 'L' : 'M'}${(60 + x1 * scale).toFixed(1)} ${(52 + y1 * scale).toFixed(1)}`;
    });
  }
  return d;
}

function SolidCycler({ start, phase, speed, locale, className, style, size = 1, mobile = false }: {
  start: number; phase: number; speed: number; locale: 'id' | 'en'; className?: string; style: Record<string, string | number>;
  size?: number; mobile?: boolean;
}) {
  const [index, setIndex] = useState(start);
  const solid = SOLIDS[index % SOLIDS.length];
  const wire = useRef<SVGPathElement>(null);

  useEffect(() => runFrames(now => {
    wire.current?.setAttribute('d', projectSolid(solid, (now / 1000) * speed));
  }, mobile), [solid, speed, mobile]);

  return (
    <svg
      className={`${styles.sketch} ${className ?? ''}`}
      style={vars({ ...style, '--cycle': '9s', '--phase': `${phase}s` })}
      width={132 * size}
      height={134 * size}
      viewBox="0 0 120 122"
    >
      <g className={styles.fadeCycle} onAnimationIteration={() => setIndex(i => i + 1)}>
        <path ref={wire} strokeWidth="1.2" d={projectSolid(solid, 0.6)} />
        <text className={styles.shapeName} x="60" y="116" textAnchor="middle">{solid.name[locale]}</text>
      </g>
    </svg>
  );
}

// ── Motion: a rolling ball showing constant velocity, acceleration and deceleration ──
const TRACK = { x0: 26, x1: 234, y: 58, r: 9, ghosts: 7 };
const MOTIONS: {
  name: { id: string; en: string };
  formula: string;
  dir: 1 | -1;
  pos: (u: number) => number; // 0..1 along the track
  vel: (u: number) => number; // 0..1 of top speed
}[] = [
  { name: { id: 'Kecepatan tetap', en: 'Constant velocity' }, formula: 'v = s / t', dir: 1, pos: u => u, vel: () => 0.55 },
  { name: { id: 'Percepatan', en: 'Acceleration' }, formula: 'a = Δv / Δt', dir: -1, pos: u => u * u, vel: u => u },
  { name: { id: 'Perlambatan', en: 'Deceleration' }, formula: 'v = v₀ − at', dir: 1, pos: u => 2 * u - u * u, vel: u => 1 - u },
];

function motionFrame(motion: (typeof MOTIONS)[number], u: number) {
  const place = (v: number) => {
    const along = motion.pos(v);
    return TRACK.x0 + (motion.dir === 1 ? along : 1 - along) * (TRACK.x1 - TRACK.x0);
  };
  const x = place(u);
  const tip = x + motion.dir * (TRACK.r + 6 + 34 * motion.vel(u));
  const cy = TRACK.y - TRACK.r;
  return {
    x,
    spin: ((x - TRACK.x0) / TRACK.r) * (180 / Math.PI),
    // Velocity vector: longer means faster
    arrow: `M${(x + motion.dir * (TRACK.r + 3)).toFixed(1)} ${cy}H${tip.toFixed(1)}m${-5 * motion.dir} -4l${5 * motion.dir} 4l${-5 * motion.dir} 4`,
    // Positions at equal time steps: even spacing = constant speed, widening = speeding up
    ghosts: Array.from({ length: TRACK.ghosts }, (_, k) => {
      const at = k / (TRACK.ghosts - 1);
      return { x: place(at).toFixed(1), on: at < u - 0.02 };
    }),
  };
}

function Motion({ locale }: { locale: 'id' | 'en' }) {
  const [index, setIndex] = useState(0);
  const motion = MOTIONS[index % MOTIONS.length];
  const ball = useRef<SVGGElement>(null);
  const arrow = useRef<SVGPathElement>(null);
  const ghosts = useRef<SVGGElement>(null);
  const still = motionFrame(motion, 0.6);
  const cy = TRACK.y - TRACK.r;

  useEffect(() => {
    let started = 0;
    return runFrames(now => {
      started ||= now;
      // Wait for the fade-in, then travel for 4.4s of the 7s cycle
      const f = motionFrame(motion, Math.min(1, Math.max(0, (now - started - 700) / 4400)));
      ball.current?.setAttribute('transform', `translate(${f.x.toFixed(1)} ${cy}) rotate(${f.spin.toFixed(1)})`);
      arrow.current?.setAttribute('d', f.arrow);
      f.ghosts.forEach((g, k) => {
        const dot = ghosts.current?.children[k];
        dot?.setAttribute('cx', g.x);
        dot?.setAttribute('opacity', g.on ? '0.45' : '0');
      });
    });
  }, [motion, cy]);

  return (
    <svg className={styles.sketch} style={vars({ right: '3%', top: '63%', '--shift': 18, '--cycle': '7s' })} width="260" height="96" viewBox="0 0 260 96">
      <g className={styles.fadeCycle} onAnimationIteration={() => setIndex(i => i + 1)}>
        <path className={styles.faint} d={`M14 ${TRACK.y}H246${Array.from({ length: 11 }, (_, i) => `M${14 + i * 23.2} ${TRACK.y}v5`).join('')}`} />
        <g ref={ghosts} className={styles.solid}>
          {still.ghosts.map((g, k) => <circle key={k} cx={g.x} cy={cy} r="2.2" opacity={g.on ? 0.45 : 0} />)}
        </g>
        <path ref={arrow} d={still.arrow} />
        <g ref={ball} transform={`translate(${still.x.toFixed(1)} ${cy}) rotate(${still.spin.toFixed(1)})`}>
          <circle r={TRACK.r} />
          <path d={`M${-TRACK.r} 0H${TRACK.r}M0 ${-TRACK.r}V${TRACK.r}`} className={styles.faint} />
        </g>
        <text x="14" y="18">{motion.formula}</text>
        <text className={styles.shapeName} x="130" y="88" textAnchor="middle">{motion.name[locale]}</text>
      </g>
    </svg>
  );
}

// ── DNA double helix, turning around its own axis ───────────────────────────
const DNA = { cx: 40, amp: 22, top: 14, step: 18, rungs: 13, twist: 0.56 };
function helix(turn: number) {
  let a = '';
  let b = '';
  let rungs = '';
  const height = DNA.step * (DNA.rungs - 1);
  for (let y = 0; y <= height; y += 3) {
    const dx = DNA.amp * Math.sin(turn + (y / DNA.step) * DNA.twist);
    a += `${y ? 'L' : 'M'}${(DNA.cx + dx).toFixed(1)} ${DNA.top + y}`;
    b += `${y ? 'L' : 'M'}${(DNA.cx - dx).toFixed(1)} ${DNA.top + y}`;
  }
  const nodes = Array.from({ length: DNA.rungs }, (_, i) => {
    const angle = turn + i * DNA.twist;
    const dx = DNA.amp * Math.sin(angle);
    const y = DNA.top + i * DNA.step;
    rungs += `M${(DNA.cx + dx).toFixed(1)} ${y}L${(DNA.cx - dx).toFixed(1)} ${y}`;
    return { x: (DNA.cx + dx).toFixed(1), y, depth: Math.cos(angle) }; // depth 1 = front
  });
  return { a, b, rungs, nodes };
}
const nodeSize = (depth: number) => (2.6 + depth * 1.1).toFixed(2);
const nodeAlpha = (depth: number) => (0.6 + depth * 0.4).toFixed(2);

// Spots the helix visits in turn: it fades out, moves, then fades back in
const DNA_SPOTS = [
  { left: '90%', top: '31%', rotate: '14deg' },
  { left: '45%', top: '10%', rotate: '-18deg' },
  { left: '19%', top: '20%', rotate: '10deg' },
  { left: '66%', top: '40%', rotate: '-12deg' },
  { left: '33%', top: '36%', rotate: '22deg' },
  { left: '80%', top: '6%', rotate: '-8deg' },
];

function Dna() {
  const [spot, setSpot] = useState(0);
  const strandA = useRef<SVGPathElement>(null);
  const strandB = useRef<SVGPathElement>(null);
  const rungs = useRef<SVGPathElement>(null);
  const dots = useRef<SVGGElement>(null);
  const still = helix(0.5);

  useEffect(() => runFrames(now => {
    const h = helix(now / 1100);
    strandA.current?.setAttribute('d', h.a);
    strandB.current?.setAttribute('d', h.b);
    rungs.current?.setAttribute('d', h.rungs);
    const circles = dots.current?.children;
    if (!circles) return;
    h.nodes.forEach((n, i) => {
      const front = circles[i * 2];
      const back = circles[i * 2 + 1];
      front.setAttribute('cx', n.x);
      front.setAttribute('r', nodeSize(n.depth));
      front.setAttribute('opacity', nodeAlpha(n.depth));
      back.setAttribute('cx', (2 * DNA.cx - Number(n.x)).toFixed(1));
      back.setAttribute('r', nodeSize(-n.depth));
      back.setAttribute('opacity', nodeAlpha(-n.depth));
    });
  }), []);

  return (
    <svg className={styles.sketch} style={vars({ ...DNA_SPOTS[spot % DNA_SPOTS.length], '--shift': 20, '--cycle': '11s' })} width="74" height="250" viewBox="0 0 80 270">
      <g className={styles.fadeCycle} onAnimationIteration={() => setSpot(n => n + 1)}>
      <path ref={rungs} className={styles.faint} d={still.rungs} />
      <path ref={strandA} strokeWidth="1.8" d={still.a} />
      <path ref={strandB} strokeWidth="1.8" d={still.b} />
      <g ref={dots} className={styles.solid}>
        {still.nodes.flatMap((n, i) => [
          <circle key={`a${i}`} cx={n.x} cy={n.y} r={nodeSize(n.depth)} opacity={nodeAlpha(n.depth)} />,
          <circle key={`b${i}`} cx={(2 * DNA.cx - Number(n.x)).toFixed(1)} cy={n.y} r={nodeSize(-n.depth)} opacity={nodeAlpha(-n.depth)} />,
        ])}
      </g>
      <text className={styles.shapeName} x="40" y="262" textAnchor="middle">DNA</text>
      </g>
    </svg>
  );
}

/** Decorative layer over the desktop login photo. */
export function LearningBackdrop({ items, level, locale }: { items: BackdropItem[]; level: 'basic' | 'advanced'; locale: 'id' | 'en' }) {
  const root = useRef<HTMLDivElement>(null);
  const cursor = useRef(SLOTS.length);
  const takeNext = () => cursor.current++ % items.length;

  // Pointer parallax: nearer layers shift further, eased toward the pointer
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = root.current;
    if (!el) return;
    const target = { x: 0, y: 0 };
    const now = { x: 0, y: 0 };
    let frame = 0;
    const step = () => {
      now.x += (target.x - now.x) * 0.06;
      now.y += (target.y - now.y) * 0.06;
      el.style.setProperty('--px', now.x.toFixed(4));
      el.style.setProperty('--py', now.y.toFixed(4));
      const moving = Math.abs(target.x - now.x) + Math.abs(target.y - now.y) > 0.002;
      frame = moving ? requestAnimationFrame(step) : 0;
    };
    const onMove = (e: PointerEvent) => {
      if (!el.offsetParent) return; // hidden below the desktop breakpoint
      target.x = (e.clientX / window.innerWidth) * 2 - 1;
      target.y = (e.clientY / window.innerHeight) * 2 - 1;
      if (!frame) frame = requestAnimationFrame(step);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={root} className={styles.root} aria-hidden="true">
      <div className={styles.grid} />
      {SLOTS.map((slot, i) => (
        <FloatingItem key={i} slot={slot} first={i} items={items} takeNext={takeNext} />
      ))}
      <ScienceCycler />
      <ShapeCycler start={0} phase={0} locale={locale} style={{ left: '3%', top: '57%', '--shift': 12 }} />
      <ShapeCycler start={4} phase={-3.5} locale={locale} className="max-xl:hidden" style={{ left: '60%', top: '46%', '--shift': 18 }} />
      <ShapeCycler start={8} phase={-7} locale={locale} className="max-xl:hidden" style={{ left: '13%', top: '40%', '--shift': 8 }} />
      <SolidCycler start={0} phase={0} speed={0.7} locale={locale} style={{ left: '26%', top: '61%', '--shift': 22 }} />
      <SolidCycler start={5} phase={-4.5} speed={-0.55} locale={locale} className="max-xl:hidden" style={{ right: '22%', top: '17%', '--shift': 14 }} />
      <Dna />
      <Motion locale={locale} />
      <Phasor />
      {level === 'basic' && <FractionPie />}
    </div>
  );
}

/** Mobile strip above the typed quote: a spinning solid, one formula or term at a time, and the science models. */
export function MobileFormulas({ items, locale }: { items: BackdropItem[]; locale: 'id' | 'en' }) {
  const [index, setIndex] = useState(0);
  const item = items[index % items.length];
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative z-10 mt-4 h-[72px] w-full max-w-sm text-white lg:hidden [@media(max-height:720px)]:hidden"
      style={vars({ '--px': 0, '--py': 0, '--cycle': '5s' })}
    >
      <SolidCycler start={2} phase={-2} speed={0.8} locale={locale} size={0.52} mobile style={{ left: 0, top: 0 }} />
      <div className="absolute inset-x-[76px] inset-y-0 flex items-center justify-center overflow-hidden">
        <div className={styles.fadeCycle} onAnimationIteration={() => setIndex(i => i + 1)}>
          {item.kind === 'math'
            ? <span className={styles.ticker} dangerouslySetInnerHTML={{ __html: item.html }} />
            : <span className={styles.term}>{item.text}</span>}
        </div>
      </div>
      <ScienceCycler size={62} style={{ right: 0, top: 4 }} />
    </div>
  );
}
