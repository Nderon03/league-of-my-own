/**
 * The art on a player card, drawn to look solid: a crest (a made-up badge that grows with your
 * level, never a club's), the back of a shirt with your name and number, or the trophy you've
 * earned. Your DESIGN (stripes, hoops, a sash…) is painted on the crest and the shirt, in your kit's
 * colours; trims are your level's metal. Big art moves: light sweeps over it, stars and gems glint.
 * SVG only, so it looks the same everywhere and stays sharp at any size.
 */
import React, { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop, Text as SvgText, TextPath } from 'react-native-svg';
import { crestFor, materialFor, trophyFor, type Look } from '@/lib/cosmetics';
import { Morph } from './Morph';
import { blip, loop, pulse, useClock } from './useClock';

const useSvgId = () => useId().replace(/[^a-zA-Z0-9]/g, '');
export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';
const inkOn = (hex: string) => {
  const n = parseInt(hex.replace('#', ''), 16);
  const l = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.6 ? '#120818' : '#FFFFFF';
};
const SANS = 'Helvetica, Arial, sans-serif';
const OUTLINE = { stroke: '#000000', strokeOpacity: 0.55, strokeLinejoin: 'round' as const };
const PAINT = { paintOrder: 'stroke' } as object; // draws the outline under the fill (web and iOS); not in the typings
const star = (cx: number, cy: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    return `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
  }).join(' ');
const glint = (cx: number, cy: number, r: number) => `M${cx} ${cy - r} L${cx + r * 0.22} ${cy - r * 0.22} L${cx + r} ${cy} L${cx + r * 0.22} ${cy + r * 0.22} L${cx} ${cy + r} L${cx - r * 0.22} ${cy + r * 0.22} L${cx - r} ${cy} L${cx - r * 0.22} ${cy - r * 0.22} Z`;

/**
 * A design painted inside a box (0,0)–(w,h): `a` is the base colour (already filled), `b` the
 * second colour, `acc` the accent.
 */
export function DesignLayer({ design, w, h, b, acc }: { design: string; w: number; h: number; b: string; acc: string }) {
  const m = Math.min(w, h);
  switch (design) {
    case 'stripes':
      return <G>{Array.from({ length: 4 }, (_, i) => <Rect key={i} x={w * (0.1 + i * 0.22)} y={0} width={w * 0.11} height={h} fill={b} />)}</G>;
    case 'hoops':
      return <G>{Array.from({ length: 4 }, (_, i) => <Rect key={i} x={0} y={h * (0.12 + i * 0.24)} width={w} height={h * 0.12} fill={b} />)}</G>;
    case 'halves':
      return <Rect x={w * 0.5} y={0} width={w * 0.5} height={h} fill={b} />;
    case 'sash':
      return <Polygon points={`${w * 0.05},0 ${w * 0.32},0 ${w * 0.95},${h} ${w * 0.68},${h}`} fill={acc} />;
    case 'chevron':
      return <Polygon points={`0,${h * 0.3} ${w * 0.5},${h * 0.55} ${w},${h * 0.3} ${w},${h * 0.46} ${w * 0.5},${h * 0.71} 0,${h * 0.46}`} fill={acc} />;
    case 'quarters':
      return (
        <G>
          <Rect x={w * 0.5} y={0} width={w * 0.5} height={h * 0.5} fill={b} />
          <Rect x={0} y={h * 0.5} width={w * 0.5} height={h * 0.5} fill={b} />
        </G>
      );
    case 'bolt':
      return <Polygon points={`${w * 0.62},0 ${w * 0.3},${h * 0.52} ${w * 0.5},${h * 0.52} ${w * 0.36},${h} ${w * 0.74},${h * 0.42} ${w * 0.54},${h * 0.42} ${w * 0.7},0`} fill={acc} />;
    case 'stars':
      return (
        <G>
          {[[0.3, 0.3, 0.09], [0.7, 0.22, 0.06], [0.62, 0.62, 0.1], [0.24, 0.72, 0.06], [0.84, 0.82, 0.05]].map(([x, y, r], i) => <Polygon key={i} points={star(w * x, h * y, m * r)} fill={acc} opacity={0.9} />)}
        </G>
      );
    case 'crown':
      return (
        <G>
          <Polygon points={`${w * 0.22},${h * 0.62} ${w * 0.2},${h * 0.3} ${w * 0.36},${h * 0.46} ${w * 0.5},${h * 0.24} ${w * 0.64},${h * 0.46} ${w * 0.8},${h * 0.3} ${w * 0.78},${h * 0.62}`} fill={acc} />
          <Rect x={w * 0.22} y={h * 0.64} width={w * 0.56} height={h * 0.07} fill={acc} />
        </G>
      );
    case 'galaxy':
      return (
        <G>
          <Ellipse cx={w * 0.5} cy={h * 0.5} rx={w * 0.55} ry={h * 0.18} fill={acc} opacity={0.22} transform={`rotate(-25 ${w * 0.5} ${h * 0.5})`} />
          <Ellipse cx={w * 0.5} cy={h * 0.5} rx={w * 0.35} ry={h * 0.08} fill="#FFFFFF" opacity={0.25} transform={`rotate(-25 ${w * 0.5} ${h * 0.5})`} />
          {Array.from({ length: 18 }, (_, i) => <Rect key={i} x={((i * 37) % 100) / 100 * w} y={((i * 53) % 100) / 100 * h} width={m * 0.02} height={m * 0.02} fill="#FFFFFF" opacity={0.9} />)}
          <Polygon points={star(w * 0.72, h * 0.28, m * 0.07)} fill="#FFFFFF" />
        </G>
      );
    default:
      return null;
  }
}

type ArtLook = Pick<Look, 'kit' | 'design' | 'number' | 'level'>;

/** The back of a shirt: your surname across the shoulders and your number. */
export function Shirt({ name, look, size = 120, t: fixed }: { name: string; look: ArtLook; size?: number; t?: number | null }) {
  const id = useSvgId();
  const t = useArtTime(size, fixed);
  const [a, b] = look.kit.colors;
  const acc = look.kit.accent;
  const mat = materialFor(look.level);
  // light kits get dark lettering with a light edge, everything else white with a dark edge
  const ink = inkOn(a);
  const edge = ink === '#FFFFFF' ? OUTLINE : { stroke: '#FFFFFF', strokeOpacity: 0.75, strokeLinejoin: 'round' as const };
  const surname = (name.trim().split(/\s+/).pop() ?? name).toUpperCase().slice(0, 11);
  const body = 'M30 8 L42 4 C46 10 54 10 58 4 L70 8 L94 22 L84 42 L74 36 L74 96 L26 96 L26 36 L16 42 L6 22 Z';
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <ClipPath id={`sh${id}`}><Path d={body} /></ClipPath>
        <LinearGradient id={`fold${id}`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#000" stopOpacity={0.28} />
          <Stop offset="0.3" stopColor="#FFF" stopOpacity={0.1} />
          <Stop offset="0.55" stopColor="#000" stopOpacity={0} />
          <Stop offset="1" stopColor="#000" stopOpacity={0.32} />
        </LinearGradient>
        <LinearGradient id={`trim${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={mat.metal[0]} />
          <Stop offset="0.5" stopColor={mat.metal[1]} />
          <Stop offset="1" stopColor={mat.metal[2]} />
        </LinearGradient>
      </Defs>
      <Path d={body} fill="#000" opacity={0.3} transform="translate(1.5 2.5)" />
      <G clipPath={`url(#sh${id})`}>
        <Rect x={0} y={0} width={100} height={100} fill={a} />
        <DesignLayer design={look.design.key} w={100} h={100} b={b} acc={acc} />
        <Rect x={0} y={0} width={100} height={100} fill={`url(#fold${id})`} />
        {/* cuffs and hem in your level's metal */}
        <Polygon points="6,22 10,20 20,40 16,42" fill={`url(#trim${id})`} />
        <Polygon points="94,22 90,20 80,40 84,42" fill={`url(#trim${id})`} />
        <Rect x={26} y={92} width={48} height={4} fill={`url(#trim${id})`} />
        {look.level >= 5 ? <Sheen t={t} period={4800} strength={0.28} /> : null}
      </G>
      <Path d="M42 4 C46 10 54 10 58 4" stroke={`url(#trim${id})`} strokeWidth={3} fill="none" />
      <Path d={body} stroke="#000" strokeOpacity={0.35} strokeWidth={1} fill="none" />
      <SvgText fontFamily={SANS} x={50} y={30} fontSize={surname.length > 8 ? 7 : 8.5} fontWeight="900" fill={ink} textAnchor="middle" letterSpacing={0.6} {...edge} strokeWidth={1.2} {...PAINT}>{surname}</SvgText>
      <SvgText fontFamily={SANS} x={50} y={74} fontSize={look.number && look.number > 9 ? 36 : 40} fontWeight="900" fill={ink} textAnchor="middle" {...edge} strokeWidth={2} {...PAINT}>{look.number ?? initials(name)}</SvgText>
      {mat.sparkle ? <Sparkles t={t} at={[[80, 14, 5], [20, 50, 3.4], [66, 86, 3]]} /> : null}
    </Svg>
  );
}

// ── Moving light, shared by every art ───────────────────────────────────────────────────────
/** the art's clock: live when big enough to notice, a fixed `t` when given (null = still pose) */
function useArtTime(size: number, t?: number | null) {
  const live = useClock(t === undefined && size >= 70);
  return t === undefined ? live : t;
}

/** a bright diagonal band that sweeps across whatever clip it sits in, every `period` ms */
function Sheen({ t, period = 4200, offset = 0, strength = 0.45 }: { t: number | null; period?: number; offset?: number; strength?: number }) {
  if (t === null) return null;
  const p = loop(t, period, offset);
  if (p > 0.45) return null;
  const x = -40 + (p / 0.45) * 190;
  return (
    <G>
      <Polygon points={`${x},0 ${x + 16},0 ${x - 14},100 ${x - 30},100`} fill="#FFFFFF" opacity={strength} />
      <Polygon points={`${x + 22},0 ${x + 26},0 ${x - 4},100 ${x - 8},100`} fill="#FFFFFF" opacity={strength * 0.6} />
    </G>
  );
}

/** four-point sparkles that pop one after another; still pose shows them all */
function Sparkles({ t, at, period = 2600 }: { t: number | null; at: [number, number, number][]; period?: number }) {
  return (
    <G>
      {at.map(([x, y, r], i) => {
        const s = t === null ? 1 : blip(loop(t, period, -i * (period / at.length)), 0, 0.42);
        return s > 0.03 ? <Path key={i} d={glint(x, y, r * s)} fill="#FFFFFF" opacity={0.95} /> : null;
      })}
    </G>
  );
}

// ── The crest ───────────────────────────────────────────────────────────────────────────────
interface Shape { outer: string; cx: number; cy: number; inset: number }
/** a new badge shape every couple of levels (CRESTS in cosmetics) */
const SHAPES: Record<number, Shape> = {
  1: { outer: 'M18 22 L82 22 L82 52 C82 73 68 86 50 94 C32 86 18 73 18 52 Z', cx: 50, cy: 56, inset: 0.86 },
  3: { outer: 'M15 25 L35 25 L50 17 L65 25 L85 25 L85 58 C85 79 69 92 50 94 C31 92 15 79 15 58 Z', cx: 50, cy: 57, inset: 0.87 },
  5: { outer: 'M50 20 A37 37 0 1 1 49.99 20 Z', cx: 50, cy: 57, inset: 0.7 },
  7: { outer: 'M22 33 Q50 24 78 33 L78 56 C78 73 66 84 50 90 C34 84 22 73 22 56 Z', cx: 50, cy: 58, inset: 0.86 },
  9: { outer: 'M23 31 C33 25 42 30 50 24 C58 30 67 25 77 31 C72 41 74 49 79 55 C78 72 66 83 50 90 C34 83 22 72 21 55 C26 49 28 41 23 31 Z', cx: 50, cy: 58, inset: 0.85 },
  10: { outer: 'M50 24 L78 32 L78 56 C78 73 66 84 50 91 C34 84 22 73 22 56 L22 32 Z', cx: 50, cy: 58, inset: 0.85 },
};
const STAR_ROW_Y: Record<number, number> = { 1: 10, 3: 7.5, 5: 10, 7: 5.5, 9: 5.5, 10: 8 };

/** a laurel branch up one side, leaves in the metal */
function Laurel({ side, light, dark }: { side: 1 | -1; light: string; dark: string }) {
  const P = (s: number) => {
    const [x0, y0, x1, y1, x2, y2] = [50 + side * 16, 92, 50 + side * 46, 80, 50 + side * 36, 34];
    const u = 1 - s;
    return { x: u * u * x0 + 2 * u * s * x1 + s * s * x2, y: u * u * y0 + 2 * u * s * y1 + s * s * y2, dx: 2 * u * (x1 - x0) + 2 * s * (x2 - x1), dy: 2 * u * (y1 - y0) + 2 * s * (y2 - y1) };
  };
  const leaves = Array.from({ length: 8 }, (_, i) => {
    const q = P(0.1 + i * 0.115);
    const ang = (Math.atan2(q.dy, q.dx) * 180) / Math.PI;
    const tilt = i % 2 ? 38 : -38;
    const off = i % 2 ? 2.4 : -2.4;
    const nx = -q.dy / Math.hypot(q.dx, q.dy), ny = q.dx / Math.hypot(q.dx, q.dy);
    return <Ellipse key={i} cx={q.x + nx * off} cy={q.y + ny * off} rx={4.4 - i * 0.18} ry={1.8} fill={i % 2 ? light : dark} transform={`rotate(${ang + tilt} ${q.x + nx * off} ${q.y + ny * off})`} />;
  });
  const a0 = P(0), a1 = P(0.5), a2 = P(1);
  return (
    <G>
      <Path d={`M${a0.x} ${a0.y} Q${a1.x * 2 - (a0.x + a2.x) / 2} ${a1.y * 2 - (a0.y + a2.y) / 2} ${a2.x} ${a2.y}`} stroke={dark} strokeWidth={1.1} fill="none" />
      {leaves}
    </G>
  );
}

/**
 * Your crest. Its shape grows with your level (heater, Iberian, roundel, crowned, royal, starburst),
 * it wins a star for every level, and the trims are your level's metal. Your kit and design fill
 * the shield. When it's big enough to see, light sweeps across it and the stars twinkle; from gold
 * up it glows, from jewelled up it sparkles, and the starburst's rays turn.
 */
export function Crest({ name, look, size = 120, kind: forced, t: fixed }: { name: string; look: ArtLook; size?: number; kind?: number; t?: number | null }) {
  const id = useSvgId();
  const t = useArtTime(size, fixed);
  const [a, b] = look.kit.colors;
  const acc = look.kit.accent;
  const mat = materialFor(look.level);
  const kind = forced ?? crestFor(look.level).from;
  const sh = SHAPES[kind];
  const inner = `translate(${sh.cx} ${sh.cy}) scale(${sh.inset}) translate(${-sh.cx} ${-sh.cy})`;
  const surname = (name.trim().split(/\s+/).pop() ?? name).toUpperCase().slice(0, 10);
  const nStars = Math.max(1, Math.min(10, look.level));
  const crowned = kind === 7 || kind === 9;
  const rich = kind >= 9;
  const gems = ['#FF2882', '#04F5FF', '#00FF85', '#F5C451', '#A78BFA'];
  // stars along a gentle arc over the top, smaller as there are more of them
  const sr = nStars <= 4 ? 4.4 : nStars <= 7 ? 3.7 : 3.15;
  const gap = sr * 2.45;
  const starAt = (i: number) => {
    const x = 50 + (i - (nStars - 1) / 2) * gap;
    return { x, y: STAR_ROW_Y[kind] + ((x - 50) / 45) ** 2 * 7 };
  };
  const glow = t === null ? 0.55 : 0.4 + 0.35 * pulse(loop(t, 3400));
  const spin = t === null ? 0 : (t / 90) % 360;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel={`${name}'s ${crestFor(look.level).name.toLowerCase()} crest, ${nStars} ${nStars === 1 ? 'star' : 'stars'}`}>
      <Defs>
        <LinearGradient id={`rim${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={mat.metal[0]} />
          <Stop offset="0.45" stopColor={mat.metal[1]} />
          <Stop offset="1" stopColor={mat.metal[2]} />
        </LinearGradient>
        <LinearGradient id={`face${id}`} x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0" stopColor={a} />
          <Stop offset="1" stopColor={a} stopOpacity={0.92} />
        </LinearGradient>
        <LinearGradient id={`gloss${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFF" stopOpacity={0.3} />
          <Stop offset="0.42" stopColor="#FFF" stopOpacity={0.04} />
          <Stop offset="0.43" stopColor="#000" stopOpacity={0} />
          <Stop offset="1" stopColor="#000" stopOpacity={0.32} />
        </LinearGradient>
        <RadialGradient id={`glow${id}`} cx="50%" cy="55%" r="50%">
          <Stop offset="0" stopColor={mat.metal[1]} stopOpacity={0.9} />
          <Stop offset="0.6" stopColor={mat.metal[1]} stopOpacity={0.25} />
          <Stop offset="1" stopColor={mat.metal[1]} stopOpacity={0} />
        </RadialGradient>
        <ClipPath id={`in${id}`}><Path d={sh.outer} transform={inner} /></ClipPath>
        <ClipPath id={`out${id}`}><Path d={sh.outer} /></ClipPath>
        {kind === 5 ? (
          <>
            <Path id={`top${id}`} d="M22 57 A28 28 0 0 1 78 57" />
            <Path id={`bot${id}`} d="M17.4 57 A32.6 32.6 0 0 0 82.6 57" />
          </>
        ) : null}
      </Defs>

      {/* glow behind from gold up, turning rays behind the starburst */}
      {kind >= 7 ? <Ellipse cx={50} cy={56} rx={48} ry={46} fill={`url(#glow${id})`} opacity={glow} /> : null}
      {kind === 10 ? (
        <G transform={`rotate(${spin} 50 57)`}>
          {Array.from({ length: 16 }, (_, i) => {
            const ang = (i / 16) * Math.PI * 2;
            const r0 = 30, r1 = i % 2 ? 41 : 48, w = 0.06;
            return <Polygon key={i} points={`${50 + Math.cos(ang - w) * r0},${57 + Math.sin(ang - w) * r0} ${50 + Math.cos(ang) * r1},${57 + Math.sin(ang) * r1} ${50 + Math.cos(ang + w) * r0},${57 + Math.sin(ang + w) * r0}`} fill={i % 2 ? mat.metal[0] : mat.metal[1]} opacity={i % 2 ? 0.55 : 0.8} />;
          })}
        </G>
      ) : null}
      {crowned || kind === 10 ? <><Laurel side={-1} light={mat.metal[0]} dark={mat.metal[2]} /><Laurel side={1} light={mat.metal[0]} dark={mat.metal[2]} /></> : null}

      {/* the badge: drop shadow, metal rim, then your kit and design inside */}
      <Path d={sh.outer} fill="#000" opacity={0.32} transform="translate(1.4 2.4)" />
      <Path d={sh.outer} fill={`url(#rim${id})`} />
      <Path d={sh.outer} fill="none" stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={0.8} />
      {kind === 5 ? <Path d={sh.outer} transform={`translate(50 57) scale(0.93) translate(-50 -57)`} fill="#0B0410" /> : null}
      <G clipPath={`url(#in${id})`}>
        <Rect x={0} y={0} width={100} height={100} fill={`url(#face${id})`} />
        <DesignLayer design={look.design.key} w={100} h={100} b={b} acc={acc} />
        {/* a chief across the top of the simpler shields carries your initials */}
        {kind <= 3 ? <Rect x={0} y={0} width={100} height={kind === 1 ? 39 : 40} fill="#0B0410" opacity={0.82} /> : null}
        <Rect x={0} y={0} width={100} height={100} fill={`url(#gloss${id})`} />
      </G>
      <Path d={sh.outer} transform={inner} fill="none" stroke="#000" strokeOpacity={0.45} strokeWidth={1.1} />
      {kind <= 3 ? <Path d={`M${kind === 1 ? 23 : 20} ${kind === 1 ? 39 : 40} L${kind === 1 ? 77 : 80} ${kind === 1 ? 39 : 40}`} stroke={mat.metal[1]} strokeWidth={1.2} /> : null}
      <G clipPath={`url(#out${id})`}><Sheen t={t} strength={0.26} /></G>

      {/* your initials: on the chief, in the roundel's middle, or on a seal at the heart of the shield */}
      {kind <= 3 ? (
        <SvgText fontFamily={SANS} x={50} y={kind === 1 ? 35.5 : 36.5} fontSize={10.5} fontWeight="900" fill={mat.metal[0]} textAnchor="middle" letterSpacing={2}>{initials(name)}</SvgText>
      ) : kind === 5 ? (
        <>
          <SvgText fontFamily={SANS} fontSize={7} fontWeight="900" fill={mat.metal[0]} letterSpacing={1.2}><TextPath href={`#top${id}`} startOffset="50%" textAnchor="middle">{surname}</TextPath></SvgText>
          <SvgText fontFamily={SANS} fontSize={6} fontWeight="900" fill={mat.metal[0]} letterSpacing={1.6}><TextPath href={`#bot${id}`} startOffset="50%" textAnchor="middle">FOOTBALL CLUB</TextPath></SvgText>
          <Circle cx={50} cy={57} r={9.5} fill="#0B0410" opacity={0.78} stroke={mat.metal[1]} strokeWidth={1.2} />
          <SvgText fontFamily={SANS} x={50} y={60.6} fontSize={9.5} fontWeight="900" fill={mat.metal[0]} textAnchor="middle">{initials(name)}</SvgText>
          {[-1, 1].map((sd) => <Polygon key={sd} points={star(50 + sd * 30.3, 57, 2.2)} fill={mat.metal[0]} />)}
        </>
      ) : (
        <>
          <Circle cx={50} cy={57} r={10.5} fill="#0B0410" opacity={0.8} stroke={`url(#rim${id})`} strokeWidth={1.8} />
          <SvgText fontFamily={SANS} x={50} y={60.8} fontSize={10} fontWeight="900" fill={mat.metal[0]} textAnchor="middle">{initials(name)}</SvgText>
        </>
      )}

      {/* the crown */}
      {crowned ? (
        <G>
          <Path d="M33 31 L31 16 L40.5 22.5 L50 12 L59.5 22.5 L69 16 L67 31 Z" fill={`url(#rim${id})`} stroke={mat.metal[2]} strokeWidth={0.8} />
          <Rect x={32.5} y={27} width={35} height={4.5} rx={1} fill={mat.metal[2]} />
          {[31, 50, 69].map((x, i) => <Circle key={x} cx={x} cy={i === 1 ? 12 : 16} r={rich ? 2.1 : 1.6} fill={rich ? gems[i] : mat.metal[0]} stroke="#000" strokeOpacity={0.3} strokeWidth={0.4} />)}
          {rich ? [38, 44, 50, 56, 62].map((x, i) => <Circle key={x} cx={x} cy={29.2} r={1.25} fill={gems[(i + 2) % 5]} />) : null}
        </G>
      ) : null}

      {/* a banner with your name from gold up */}
      {kind >= 7 ? (
        <G>
          <Path d="M10 83 L22 83 L22 94 L10 94 L14 88.5 Z" fill={b} opacity={0.85} />
          <Path d="M90 83 L78 83 L78 94 L90 94 L86 88.5 Z" fill={b} opacity={0.85} />
          <Path d="M18 80.5 Q50 85.5 82 80.5 L82 91.5 Q50 96.5 18 91.5 Z" fill={b} stroke={`url(#rim${id})`} strokeWidth={1.1} />
          <SvgText fontFamily={SANS} x={50} y={90.6} fontSize={7} fontWeight="900" fill={inkOn(b)} textAnchor="middle" letterSpacing={1.4}>{surname}</SvgText>
        </G>
      ) : null}

      {/* a star for every level, with a twinkle running along them */}
      {Array.from({ length: nStars }, (_, i) => {
        const p = starAt(i);
        const tw = t === null ? 0 : blip(loop(t, 3200), 0.04 + i * 0.045, 0.16);
        return (
          <G key={i}>
            <Polygon points={star(p.x, p.y, sr)} fill={`url(#rim${id})`} stroke="#000" strokeOpacity={0.45} strokeWidth={0.5} />
            {tw > 0.05 ? <Path d={glint(p.x, p.y, sr * 1.7 * tw)} fill="#FFFFFF" opacity={0.95} /> : null}
          </G>
        );
      })}

      {/* gems on the rim of the royal and starburst crests */}
      {rich ? [[23, 31], [77, 31], [50, 24]].slice(0, kind === 9 ? 2 : 3).map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={1.9} fill={mat.key === 'diamond' ? '#FFFFFF' : gems[i + 1]} stroke="#000" strokeOpacity={0.35} strokeWidth={0.4} />) : null}
      {mat.sparkle ? <Sparkles t={t} at={[[80, 40, 5], [24, 70, 3.6], [70, 76, 3], [30, 34, 3.2]]} /> : null}
    </Svg>
  );
}

/** each trophy's own metal: light, mid, dark */
const TROPHY_METAL: Record<number, [string, string, string]> = {
  1: ['#FFD9B0', '#C9803F', '#5A2E0E'], // bronze
  3: ['#FFFFFF', '#C6CFDC', '#4F5866'], // silver
  5: ['#F4FEFF', '#A9D3E8', '#3E5F70'], // platinum blue
  7: ['#FFF3C2', '#E8B53A', '#6B4505'], // gold
  9: ['#FFE6DC', '#E39A84', '#76362A'], // rose gold
  10: ['#FFFFFF', '#CFE6FF', '#6F8BB8'], // crystal
};

/**
 * A trophy, different for every couple of levels (or `kind` to show a particular one): its own
 * shape and metal, ribbons in your colours, your initials engraved on a dark wood plinth. Light
 * runs down the metal; the best ones glint and the Star's rays turn.
 */
export function Trophy({ name, look, size = 120, kind: forced, t: fixed }: { name: string; look: ArtLook; size?: number; kind?: number; t?: number | null }) {
  const id = useSvgId();
  const t = useArtTime(size, fixed);
  const [a, b] = look.kit.colors;
  const acc = look.kit.accent;
  const kind = forced ?? trophyFor(look.level).from;
  const m = TROPHY_METAL[kind];
  const cup = `url(#cup${id})`;
  const gemCols = ['#FF2882', '#04F5FF', '#00FF85', '#F5C451', '#A78BFA', '#FFFFFF'];
  // the cup's body, for the light that runs over it
  const body: Record<number, string> = {
    1: 'M30 18 L70 18 C70 38 62 48 50 50 C38 48 30 38 30 18 Z',
    3: 'M50 8 A28 28 0 1 1 49.9 8 Z',
    5: 'M28 10 L72 10 C72 36 62 48 50 50 C38 48 28 36 28 10 Z',
    7: 'M36 20 L64 20 C70 34 70 50 60 60 L40 60 C30 50 30 34 36 20 Z',
    9: 'M26 22 L74 22 C74 46 64 56 50 58 C36 56 26 46 26 22 Z',
    10: `M${star(50, 28, 26).split(' ').join(' L')} Z`,
  };
  const ribbon = (x: number, y: number, flip: number) => (
    <G>
      <Path d={`M${x} ${y} C${x + flip * 4} ${y + 10} ${x - flip * 2} ${y + 18} ${x + flip * 3} ${y + 28} L${x + flip * 8} ${y + 26} C${x + flip * 4} ${y + 16} ${x + flip * 9} ${y + 8} ${x + flip * 5} ${y} Z`} fill={a} stroke="#000" strokeOpacity={0.35} strokeWidth={0.6} />
      <Path d={`M${x + flip * 1.5} ${y + 2} C${x + flip * 5} ${y + 11} ${x} ${y + 18} ${x + flip * 4.5} ${y + 26}`} stroke={b} strokeWidth={1.4} fill="none" />
      <Ellipse cx={x + flip * 2.5} cy={y} rx={3} ry={2.2} fill={acc} />
    </G>
  );
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id={`cup${id}`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={m[2]} />
          <Stop offset="0.28" stopColor={m[0]} />
          <Stop offset="0.55" stopColor={m[1]} />
          <Stop offset="1" stopColor={m[2]} />
        </LinearGradient>
        <LinearGradient id={`rnd${id}`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#000" stopOpacity={0.45} />
          <Stop offset="0.3" stopColor="#FFF" stopOpacity={0.25} />
          <Stop offset="0.6" stopColor="#000" stopOpacity={0} />
          <Stop offset="1" stopColor="#000" stopOpacity={0.5} />
        </LinearGradient>
        <LinearGradient id={`ice${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="0.35" stopColor="#BFE3FF" />
          <Stop offset="0.6" stopColor="#E9D5FF" />
          <Stop offset="1" stopColor="#7F95B5" />
        </LinearGradient>
        <LinearGradient id={`wood${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#5A3420" />
          <Stop offset="1" stopColor="#24120A" />
        </LinearGradient>
        <ClipPath id={`bd${id}`}><Path d={body[kind]} /></ClipPath>
      </Defs>
      <Ellipse cx={50} cy={96} rx={30} ry={3} fill="#000" opacity={0.35} />
      {kind === 10 ? (
        <G transform={`rotate(${t === null ? 0 : (t / 70) % 360} 50 28)`} opacity={0.7}>
          {Array.from({ length: 12 }, (_, i) => {
            const ang = (i / 12) * Math.PI * 2, w = 0.07, r1 = i % 2 ? 34 : 42;
            return <Polygon key={i} points={`50,28 ${50 + Math.cos(ang - w) * r1},${28 + Math.sin(ang - w) * r1} ${50 + Math.cos(ang + w) * r1},${28 + Math.sin(ang + w) * r1}`} fill={i % 2 ? '#E9D5FF' : '#BFE3FF'} opacity={0.55} />;
          })}
        </G>
      ) : null}

      {kind === 1 ? (
        /* The Sunday Cup: a small bronze loving cup, ribbons on both handles */
        <G>
          <Path d="M31 22 C18 20 16 40 36 44" stroke={cup} strokeWidth={4.5} fill="none" />
          <Path d="M69 22 C82 20 84 40 64 44" stroke={cup} strokeWidth={4.5} fill="none" />
          <Path d={body[1]} fill={cup} />
          <Ellipse cx={50} cy={18} rx={20} ry={3} fill={m[2]} />
          <Path d="M46 50 L54 50 L55 62 L45 62 Z" fill={cup} />
          <Path d="M36 62 L64 62 L67 72 L33 72 Z" fill={cup} />
        </G>
      ) : kind === 3 ? (
        /* The County Shield: an engraved silver plate, rings and a star */
        <G>
          <Ellipse cx={50} cy={36} rx={30} ry={30} fill={m[2]} />
          <Ellipse cx={50} cy={36} rx={28} ry={28} fill={cup} />
          {Array.from({ length: 16 }, (_, i) => { const t = (i / 16) * Math.PI * 2; return <Ellipse key={i} cx={50 + Math.cos(t) * 25.5} cy={36 + Math.sin(t) * 25.5} rx={1.2} ry={1.2} fill={m[0]} stroke={m[2]} strokeWidth={0.4} />; })}
          <Path d="M44 64 L56 64 L60 72 L40 72 Z" fill={cup} />
        </G>
      ) : kind === 5 ? (
        /* Big Ears: a wide cup with huge loop handles down to the base */
        <G>
          <Path d="M30 14 C4 8 2 56 40 60" stroke={cup} strokeWidth={5.5} fill="none" />
          <Path d="M70 14 C96 8 98 56 60 60" stroke={cup} strokeWidth={5.5} fill="none" />
          <Path d={body[5]} fill={cup} />
          <Ellipse cx={50} cy={10} rx={22} ry={3.2} fill={m[2]} />
          <Path d="M47 50 L53 50 L54 62 L46 62 Z" fill={cup} />
          <Path d="M34 62 L66 62 L70 72 L30 72 Z" fill={cup} />
        </G>
      ) : kind === 7 ? (
        /* The Jug: a tall gold lidded urn, a ball on the lid */
        <G>
          <Path d="M33 30 C18 30 18 52 36 56" stroke={cup} strokeWidth={4.5} fill="none" />
          <Path d="M67 30 C82 30 82 52 64 56" stroke={cup} strokeWidth={4.5} fill="none" />
          <Path d={body[7]} fill={cup} />
          <Path d="M34 18 L66 18 L62 12 L38 12 Z" fill={cup} />
          <Ellipse cx={50} cy={8} rx={5.5} ry={5.5} fill={m[0]} stroke={m[2]} strokeWidth={0.8} />
          <Path d="M42 60 L58 60 L60 65 L40 65 Z" fill={cup} />
          <Path d="M32 65 L68 65 L70 72 L30 72 Z" fill={cup} />
        </G>
      ) : kind === 9 ? (
        /* The Crown Cup: rose gold, crowned and set with jewels */
        <G>
          <Path d="M28 28 C12 28 12 50 34 54" stroke={cup} strokeWidth={5} fill="none" />
          <Path d="M72 28 C88 28 88 50 66 54" stroke={cup} strokeWidth={5} fill="none" />
          <Path d={body[9]} fill={cup} />
          <Path d="M28 22 L28 8 L37 15 L44 4 L50 13 L56 4 L63 15 L72 8 L72 22 Z" fill={cup} stroke={m[2]} strokeWidth={0.8} />
          {[[44, 4], [56, 4], [28, 8], [72, 8], [50, 13]].map(([x, y], i) => <Ellipse key={i} cx={x} cy={y} rx={2} ry={2} fill={gemCols[i]} stroke="#FFF" strokeWidth={0.5} />)}
          <Rect x={46} y={58} width={8} height={7} fill={cup} />
          <Path d="M34 65 L66 65 L69 72 L31 72 Z" fill={cup} />
        </G>
      ) : (
        /* The Star: a cut-crystal star on a gold column */
        <G>
          <Polygon points={star(50, 28, 26)} fill={`url(#ice${id})`} stroke="#FFFFFF" strokeWidth={1} />
          {Array.from({ length: 5 }, (_, i) => { const t = (Math.PI / 5) * i * 2 - Math.PI / 2; return <Path key={i} d={`M50 28 L${50 + Math.cos(t) * 26} ${28 + Math.sin(t) * 26}`} stroke="#FFFFFF" strokeWidth={0.8} opacity={0.8} />; })}
          <Polygon points={star(50, 28, 9)} fill={a} opacity={0.75} />
          <Polygon points={star(50, 28, 5)} fill="#FFFFFF" opacity={0.8} />
          <Path d="M45 46 L55 46 L57 65 L43 65 Z" fill={TROPHY_METAL[7][1]} />
          <Path d="M32 65 L68 65 L70 72 L30 72 Z" fill={TROPHY_METAL[7][1]} stroke={TROPHY_METAL[7][2]} strokeWidth={0.8} />

        </G>
      )}

      {/* light running over the metal */}
      <G clipPath={`url(#bd${id})`}><Sheen t={t} period={kind >= 7 ? 3600 : 4600} strength={kind === 10 ? 0.6 : 0.42} /></G>
      {kind === 3 ? <Polygon points={star(50, 36, 7)} fill={m[0]} stroke={m[2]} strokeWidth={0.8} /> : null}
      {/* the shine down the metal */}
      {kind !== 10 ? <Path d={kind === 3 ? 'M30 22 C34 14 42 9 50 8' : kind === 7 ? 'M39 24 C37 36 38 46 42 54' : 'M33 22 C33 34 36 42 42 48'} stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={2.2} fill="none" strokeLinecap="round" /> : null}
      {/* ribbons in your colours on the handles */}
      {kind === 1 ? <>{ribbon(22, 30, -1)}{ribbon(78, 30, 1)}</> : null}
      {kind === 5 ? <>{ribbon(12, 30, -1)}{ribbon(88, 30, 1)}</> : null}
      {kind === 7 || kind === 9 ? <>{ribbon(20, 40, -1)}{ribbon(80, 40, 1)}</> : null}

      {/* the plinth: dark wood, a stripe in your kit, an engraved plate */}
      <Path d="M26 72 L74 72 L77 93 L23 93 Z" fill={`url(#wood${id})`} />
      <Rect x={24.5} y={74} width={51} height={3} fill={a} />
      <Rect x={33} y={80} width={34} height={9} rx={1} fill={m[1]} stroke={m[2]} strokeWidth={0.6} />
      <SvgText fontFamily={SANS} x={50} y={87} fontSize={7} fontWeight="900" fill={m[2]} textAnchor="middle" letterSpacing={1}>{look.number ? `#${look.number}` : initials(name)}</SvgText>
      {kind >= 7 ? <Sparkles t={t} at={kind >= 9 ? [[80, 16, 5], [20, 50, 3.5], [62, 40, 3]] : [[70, 18, 4], [32, 46, 3]]} /> : null}
    </Svg>
  );
}

/** Whichever art the look has; an animated kit shifts colour on it. */
export function Art({ name, look, size, t }: { name: string; look: Look; size: number; t?: number | null }) {
  if (look.kit.cycle) return <Morph pairs={look.kit.cycle}>{(colors) => <ArtOnce name={name} look={{ ...look, kit: { ...look.kit, colors } }} size={size} t={t} />}</Morph>;
  return <ArtOnce name={name} look={look} size={size} t={t} />;
}
function ArtOnce({ name, look, size, t }: { name: string; look: Look; size: number; t?: number | null }) {
  if (look.art.key === 'shirt') return <Shirt name={name} look={look} size={size} t={t} />;
  if (look.art.key === 'trophy') return <Trophy name={name} look={look} size={size} t={t} />;
  return <Crest name={name} look={look} size={size} t={t} />;
}

/** A small round badge for lists: your kit, your design, your initials. */
export function KitBadge({ name, kit, design, size = 34 }: { name: string; kit: Look['kit']; design: Look['design']; size?: number }) {
  const id = useSvgId();
  const [a, b] = kit.colors;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs><ClipPath id={`kb${id}`}><Ellipse cx={50} cy={50} rx={48} ry={48} /></ClipPath></Defs>
      <G clipPath={`url(#kb${id})`}>
        <Rect x={0} y={0} width={100} height={100} fill={a} />
        <DesignLayer design={design.key} w={100} h={100} b={b} acc={kit.accent} />
        <Rect x={0} y={0} width={100} height={100} fill="#000" opacity={0.25} />
      </G>
      <Ellipse cx={50} cy={50} rx={47} ry={47} stroke="#FFFFFF" strokeOpacity={0.3} strokeWidth={3} fill="none" />
      <SvgText fontFamily={SANS} x={50} y={63} fontSize={36} fontWeight="900" fill="#FFFFFF" textAnchor="middle" {...OUTLINE} strokeWidth={3} {...PAINT}>{initials(name)}</SvgText>
    </Svg>
  );
}
