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
  { x: 58, y: 48, depth: 0.35, dur: 28, delay: -20 },
  { x: 46, y: 64, depth: 0.4,  dur: 26, delay: -13 },
  { x: 80, y: 56, depth: 1,    dur: 20, delay: -5 },
  { x: 66, y: 68, depth: 0.9,  dur: 22, delay: -14 },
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

/** Calls `tick` every frame while the desktop layout is shown and motion is allowed. Returns cleanup. */
function runFrames(tick: (now: number) => void): () => void {
  const desktop = window.matchMedia('(min-width: 1024px)');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  const loop = (now: number) => {
    tick(now);
    frame = requestAnimationFrame(loop);
  };
  const sync = () => {
    cancelAnimationFrame(frame);
    if (desktop.matches && !calm.matches) frame = requestAnimationFrame(loop);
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

function Atom() {
  return (
    <svg className={styles.sketch} style={vars({ right: '7%', top: '15%', '--shift': 16 })} width="104" height="104" viewBox="0 0 120 120">
      <circle className={styles.solid} cx="60" cy="60" r="5" />
      {[0, 60, 120].map((deg, i) => (
        <g key={deg} transform={`rotate(${deg} 60 60)`}>
          <path className={styles.faint} d={ORBIT} />
          <circle
            className={`${styles.solid} ${styles.electron}`}
            r="3.2"
            style={vars({ offsetPath: `path('${ORBIT}')`, '--dur': `${3.6 + i * 0.9}s`, '--delay': `${-i * 1.3}s` })}
          />
        </g>
      ))}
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

function SolidCycler({ start, phase, speed, locale, className, style }: {
  start: number; phase: number; speed: number; locale: 'id' | 'en'; className?: string; style: Record<string, string | number>;
}) {
  const [index, setIndex] = useState(start);
  const solid = SOLIDS[index % SOLIDS.length];
  const wire = useRef<SVGPathElement>(null);

  useEffect(() => runFrames(now => {
    wire.current?.setAttribute('d', projectSolid(solid, (now / 1000) * speed));
  }), [solid, speed]);

  return (
    <svg
      className={`${styles.sketch} ${className ?? ''}`}
      style={vars({ ...style, '--cycle': '9s', '--phase': `${phase}s` })}
      width="132"
      height="134"
      viewBox="0 0 120 122"
    >
      <g className={styles.fadeCycle} onAnimationIteration={() => setIndex(i => i + 1)}>
        <path ref={wire} strokeWidth="1.2" d={projectSolid(solid, 0.6)} />
        <text className={styles.shapeName} x="60" y="116" textAnchor="middle">{solid.name[locale]}</text>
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

function Dna() {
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
    <svg className={styles.sketch} style={vars({ right: '3%', top: '31%', rotate: '14deg', '--shift': 20 })} width="74" height="250" viewBox="0 0 80 270">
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
      <Atom />
      <ShapeCycler start={0} phase={0} locale={locale} style={{ left: '3%', top: '57%', '--shift': 12 }} />
      <ShapeCycler start={4} phase={-3.5} locale={locale} style={{ right: '9%', top: '66%', '--shift': 18 }} />
      <ShapeCycler start={8} phase={-7} locale={locale} className="max-xl:hidden" style={{ left: '13%', top: '40%', '--shift': 8 }} />
      <SolidCycler start={0} phase={0} speed={0.7} locale={locale} style={{ left: '26%', top: '61%', '--shift': 22 }} />
      <SolidCycler start={5} phase={-4.5} speed={-0.55} locale={locale} className="max-xl:hidden" style={{ right: '22%', top: '17%', '--shift': 14 }} />
      <Dna />
      <Phasor />
      {level === 'basic' && <FractionPie />}
    </div>
  );
}
