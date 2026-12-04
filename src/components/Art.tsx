/**
 * The art on a player card, drawn to look solid: the back of a shirt with your name and number,
 * a crest (a plain heater shield, never a club's), or a trophy. Your DESIGN (stripes, hoops, a
 * sash…) is painted on whichever you chose, in your kit's colours; the trims are your level's metal.
 * SVG only, so it looks the same everywhere and stays sharp at any size.
 */
import React, { useId } from 'react';
import Svg, { ClipPath, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { materialFor, trophyFor, type Look } from '@/lib/cosmetics';
import { Morph } from './Morph';

const useSvgId = () => useId().replace(/[^a-zA-Z0-9]/g, '');
export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';
const inkOn = (hex: string) => {
  const n = parseInt(hex.replace('#', ''), 16);
  const l = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.6 ? '#120818' : '#FFFFFF';
};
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
export function Shirt({ name, look, size = 120 }: { name: string; look: ArtLook; size?: number }) {
  const id = useSvgId();
  const [a, b] = look.kit.colors;
  const acc = look.kit.accent;
  const mat = materialFor(look.level);
  const ink = look.design.key === 'plain' || look.design.key === 'stars' || look.design.key === 'galaxy' ? inkOn(a) : '#FFFFFF';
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
      </G>
      <Path d="M42 4 C46 10 54 10 58 4" stroke={`url(#trim${id})`} strokeWidth={3} fill="none" />
      <Path d={body} stroke="#000" strokeOpacity={0.35} strokeWidth={1} fill="none" />
      <SvgText x={50} y={30} fontSize={surname.length > 8 ? 7 : 8.5} fontWeight="900" fill={ink} textAnchor="middle" letterSpacing={0.6} {...OUTLINE} strokeWidth={ink === '#FFFFFF' ? 1.2 : 0} {...PAINT}>{surname}</SvgText>
      <SvgText x={50} y={74} fontSize={look.number && look.number > 9 ? 36 : 40} fontWeight="900" fill={ink} textAnchor="middle" {...OUTLINE} strokeWidth={ink === '#FFFFFF' ? 2 : 0} {...PAINT}>{look.number ?? initials(name)}</SvgText>
      {mat.sparkle ? <Path d={glint(80, 14, 5)} fill="#FFFFFF" /> : null}
    </Svg>
  );
}

/** A crest: a heater shield with your design, a metal rim, your initials and stars for your level. */
export function Crest({ name, look, size = 120 }: { name: string; look: ArtLook; size?: number }) {
  const id = useSvgId();
  const [a, b] = look.kit.colors;
  const acc = look.kit.accent;
  const mat = materialFor(look.level);
  const shield = 'M50 8 L86 18 L86 50 C86 72 70 86 50 94 C30 86 14 72 14 50 L14 18 Z';
  const inner = 'M50 15 L80 23.5 L80 50 C80 68 67 80 50 87 C33 80 20 68 20 50 L20 23.5 Z';
  const stars = Math.min(5, Math.floor((look.level - 1) / 2));
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id={`rim${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={mat.metal[0]} />
          <Stop offset="0.5" stopColor={mat.metal[1]} />
          <Stop offset="1" stopColor={mat.metal[2]} />
        </LinearGradient>
        <LinearGradient id={`gloss${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFF" stopOpacity={0.28} />
          <Stop offset="0.5" stopColor="#FFF" stopOpacity={0} />
          <Stop offset="1" stopColor="#000" stopOpacity={0.3} />
        </LinearGradient>
        <ClipPath id={`in${id}`}><Path d={inner} /></ClipPath>
      </Defs>
      <Path d={shield} fill="#000" opacity={0.3} transform="translate(1.5 2.5)" />
      <Path d={shield} fill={`url(#rim${id})`} />
      <G clipPath={`url(#in${id})`}>
        <Rect x={0} y={0} width={100} height={100} fill={a} />
        <DesignLayer design={look.design.key} w={100} h={100} b={b} acc={acc} />
        <Rect x={0} y={0} width={100} height={100} fill={`url(#gloss${id})`} />
      </G>
      {/* a band across the middle with your initials */}
      <Rect x={20} y={46} width={60} height={18} fill="#0B0410" opacity={0.78} />
      <SvgText x={50} y={60} fontSize={13} fontWeight="900" fill={mat.metal[0]} textAnchor="middle" letterSpacing={1.5}>{initials(name)}</SvgText>
      {Array.from({ length: stars }, (_, i) => <Polygon key={i} points={star(50 + (i - (stars - 1) / 2) * 10, 4.5, 4)} fill={mat.metal[1]} stroke="#000" strokeOpacity={0.4} strokeWidth={0.5} />)}
      {mat.sparkle ? <Path d={glint(78, 22, 5)} fill="#FFFFFF" /> : null}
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
 * shape and metal, your kit's design on a band round the cup, ribbons in your colours, your
 * initials engraved on a dark wood plinth.
 */
export function Trophy({ name, look, size = 120, kind: forced }: { name: string; look: ArtLook; size?: number; kind?: number }) {
  const id = useSvgId();
  const [a, b] = look.kit.colors;
  const acc = look.kit.accent;
  const kind = forced ?? trophyFor(look.level).from;
  const m = TROPHY_METAL[kind];
  const cup = `url(#cup${id})`;
  const gemCols = ['#FF2882', '#04F5FF', '#00FF85', '#F5C451', '#A78BFA', '#FFFFFF'];
  // the cup's body (for the design band) and where the band sits, per trophy
  const body: Record<number, string> = {
    1: 'M30 18 L70 18 C70 38 62 48 50 50 C38 48 30 38 30 18 Z',
    3: 'M50 8 A28 28 0 1 1 49.9 8 Z',
    5: 'M28 10 L72 10 C72 36 62 48 50 50 C38 48 28 36 28 10 Z',
    7: 'M36 20 L64 20 C70 34 70 50 60 60 L40 60 C30 50 30 34 36 20 Z',
    9: 'M26 22 L74 22 C74 46 64 56 50 58 C36 56 26 46 26 22 Z',
    10: '',
  };
  const band: Record<number, [number, number]> = { 1: [26, 10], 3: [30, 12], 5: [20, 11], 7: [36, 11], 9: [36, 9], 10: [0, 0] };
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
        {body[kind] ? <ClipPath id={`bd${id}`}><Path d={body[kind]} /></ClipPath> : null}
      </Defs>
      <Ellipse cx={50} cy={96} rx={30} ry={3} fill="#000" opacity={0.35} />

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
          <Path d={glint(28, 12, 5)} fill="#FFFFFF" />
          <Path d={glint(74, 40, 3.5)} fill="#FFFFFF" />
        </G>
      )}

      {/* your kit's design on a band round the cup, shaded so it wraps */}
      {body[kind] ? (
        <G clipPath={`url(#bd${id})`}>
          <Rect x={0} y={band[kind][0]} width={100} height={band[kind][1]} fill={a} />
          <G transform={`translate(0 ${band[kind][0]})`}>
            <DesignLayer design={look.design.key} w={100} h={band[kind][1]} b={b} acc={acc} />
          </G>
          <Rect x={0} y={band[kind][0]} width={100} height={0.9} fill={m[0]} />
          <Rect x={0} y={band[kind][0] + band[kind][1] - 0.9} width={100} height={0.9} fill={m[2]} />
          <Path d={body[kind]} fill={`url(#rnd${id})`} />
        </G>
      ) : null}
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
      <SvgText x={50} y={87} fontSize={7} fontWeight="900" fill={m[2]} textAnchor="middle" letterSpacing={1}>{look.number ? `#${look.number}` : initials(name)}</SvgText>
      {kind >= 9 ? <><Path d={glint(80, 16, 5)} fill="#FFFFFF" /><Path d={glint(20, 50, 3.5)} fill="#FFFFFF" /></> : null}
    </Svg>
  );
}

/** a five-sided panel at the origin, pointing up */
const PENT = Array.from({ length: 5 }, (_, i) => { const t = -Math.PI / 2 + (i / 5) * Math.PI * 2; return `${Math.cos(t)},${Math.sin(t)}`; }).join(' ');

/**
 * Your kit's design, drawn to wrap round a ball (centre 50,48, radius 40): stripes run pole to
 * pole and hoops round it, sashes and chevrons follow its curve.
 */
function BallDesign({ design, a, b, acc: acc0 }: { design: string; a: string; b: string; acc: string }) {
  // the ball is white, so a white accent would vanish: use the kit colour instead
  const acc = inkOn(acc0) === '#120818' ? a : acc0;
  const lat = (y: number, w: number, col: string) => {
    const rx = Math.sqrt(Math.max(0, 40 * 40 - (y - 48) ** 2));
    return <Path d={`M${50 - rx} ${y} A${rx} ${rx * 0.22} 0 0 0 ${50 + rx} ${y}`} stroke={col} strokeWidth={w} fill="none" />;
  };
  const lon = (rx: number, w: number, col: string) =>
    rx < 1 ? <Rect x={50 - w / 2} y={0} width={w} height={100} fill={col} /> : <Ellipse cx={50} cy={48} rx={rx} ry={40} stroke={col} strokeWidth={w} fill="none" />;
  switch (design) {
    case 'stripes':
      return <G>{lon(0, 8, a)}{lon(26, 7, a)}</G>;
    case 'hoops':
      return <G>{[22, 40, 58, 76].map((y) => <G key={y}>{lat(y, 7, a)}</G>)}</G>;
    case 'halves':
      return <Path d="M50 8 A16 40 0 0 1 50 88 L100 88 L100 8 Z" fill={a} />;
    case 'sash':
      return <G transform="rotate(-32 50 48)"><Path d="M10 48 A40 13 0 0 0 90 48" stroke={acc} strokeWidth={11} fill="none" /></G>;
    case 'chevron':
      return <Path d="M14 28 Q34 60 50 66 Q66 60 86 28" stroke={acc} strokeWidth={9} fill="none" strokeLinejoin="round" />;
    case 'quarters':
      return (
        <G>
          <Path d="M50 8 C60 8 66 30 66 48 L90 48 C90 26 72 8 50 8 Z" fill={a} />
          <Path d="M50 88 C40 88 34 66 34 48 L10 48 C10 70 28 88 50 88 Z" fill={a} />
        </G>
      );
    case 'bolt':
      return <Polygon points="58,6 30,52 47,52 36,92 72,42 54,42 66,6" fill={acc} />;
    case 'stars':
      return <G>{[[34, 30, 7], [66, 26, 5], [62, 64, 7], [30, 66, 5], [80, 48, 4], [20, 46, 4]].map(([x, y, r], i) => <Polygon key={i} points={star(x, y, r)} fill={acc} />)}</G>;
    case 'crown':
      return <G><Polygon points="30,36 30,20 40,28 50,14 60,28 70,20 70,36" fill={acc} /><Rect x={30} y={37} width={40} height={4} fill={acc} /></G>;
    case 'galaxy':
      return (
        <G>
          <Rect x={0} y={0} width={100} height={100} fill="#120A2E" />
          <Ellipse cx={50} cy={48} rx={42} ry={12} fill={acc} opacity={0.35} transform="rotate(-25 50 48)" />
          <Ellipse cx={50} cy={48} rx={26} ry={5} fill="#FFFFFF" opacity={0.35} transform="rotate(-25 50 48)" />
          {Array.from({ length: 22 }, (_, i) => <Rect key={i} x={10 + ((i * 37) % 80)} y={10 + ((i * 53) % 78)} width={1.2} height={1.2} fill="#FFFFFF" />)}
        </G>
      );
    default:
      return null;
  }
}

/** A match ball: white with your kit's design wrapped round it, panels and seams, lit like a sphere. */
export function Ball({ name, look, size = 120 }: { name: string; look: ArtLook; size?: number }) {
  const id = useSvgId();
  const [a, b] = look.kit.colors;
  const acc = look.kit.accent;
  const mat = materialFor(look.level);
  const galaxy = look.design.key === 'galaxy';
  const panelCol = galaxy ? acc : b;
  // the outer ring of panels, foreshortened as they turn away from you
  const ring = Array.from({ length: 5 }, (_, i) => { const t = -Math.PI / 2 + Math.PI / 5 + (i / 5) * Math.PI * 2; return { t, x: 50 + Math.cos(t) * 31, y: 48 + Math.sin(t) * 31 }; });
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <ClipPath id={`bl${id}`}><Ellipse cx={50} cy={48} rx={40} ry={40} /></ClipPath>
        <RadialGradient id={`sh${id}`} cx="36%" cy="30%" r="75%">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.55} />
          <Stop offset="0.35" stopColor="#FFFFFF" stopOpacity={0} />
          <Stop offset="0.8" stopColor="#000000" stopOpacity={0.25} />
          <Stop offset="1" stopColor="#000000" stopOpacity={0.6} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={50} cy={95} rx={26} ry={3} fill="#000" opacity={0.35} />
      <G clipPath={`url(#bl${id})`}>
        <Rect x={0} y={0} width={100} height={100} fill="#F4F4F6" />
        <BallDesign design={look.design.key} a={a} b={b} acc={acc} />
        {/* seams from the centre panel out to the ring */}
        {ring.map((p, i) => <Path key={`s${i}`} d={`M${50 + Math.cos(p.t) * 11} ${48 + Math.sin(p.t) * 11} Q${50 + Math.cos(p.t) * 20} ${48 + Math.sin(p.t) * 20 - 1} ${p.x - Math.cos(p.t) * 6} ${p.y - Math.sin(p.t) * 6}`} stroke="#000" strokeOpacity={0.28} strokeWidth={0.9} fill="none" />)}
        <Polygon points={PENT} transform="translate(50 48) scale(12)" fill={panelCol} stroke="#000" strokeOpacity={0.35} strokeWidth={0.08} />
        {ring.map((p, i) => (
          <Polygon key={i} points={PENT} fill={panelCol} stroke="#000" strokeOpacity={0.35} strokeWidth={0.08}
            transform={`translate(${p.x} ${p.y}) rotate(${(p.t * 180) / Math.PI + 90}) scale(10 6.5)`} />
        ))}
        <Rect x={0} y={0} width={100} height={100} fill={`url(#sh${id})`} />
      </G>
      <Ellipse cx={50} cy={48} rx={40} ry={40} fill="none" stroke={mat.metal[1]} strokeWidth={1.6} />
      <SvgText x={50} y={51.5} fontSize={9} fontWeight="900" fill={inkOn(panelCol)} textAnchor="middle">{initials(name)}</SvgText>
      <Ellipse cx={36} cy={28} rx={7} ry={4} fill="#FFFFFF" opacity={0.45} transform="rotate(-30 36 28)" />
      {mat.sparkle ? <Path d={glint(82, 16, 5)} fill="#FFFFFF" /> : null}
    </Svg>
  );
}

/**
 * A football boot in your kit: the design on the upper, a sole plate in your second colour,
 * studs and eyelets in your level's metal. At level 10 it's the real Golden Boot.
 */
export function Boot({ name, look, size = 120 }: { name: string; look: ArtLook; size?: number }) {
  const id = useSvgId();
  const golden = look.level >= 10;
  const [a0, b] = look.kit.colors;
  const acc = look.kit.accent;
  const mat = materialFor(look.level);
  const gold = TROPHY_METAL[7];
  const a = golden ? gold[1] : a0;
  const upper = 'M14 44 C13 36 18 31 26 31 L38 31 C42 31 44 34 47 37 C55 42 67 45 78 48 C87 51 91 56 89 61 L16 62 C13 60 13 52 14 44 Z';
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <ClipPath id={`up${id}`}><Path d={upper} /></ClipPath>
        <LinearGradient id={`vol${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.35} />
          <Stop offset="0.45" stopColor="#FFFFFF" stopOpacity={0} />
          <Stop offset="1" stopColor="#000000" stopOpacity={0.45} />
        </LinearGradient>
        <LinearGradient id={`wood${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#5A3420" />
          <Stop offset="1" stopColor="#24120A" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={50} cy={96} rx={32} ry={3} fill="#000" opacity={0.35} />
      <G transform="translate(50 76) scale(1.14) translate(-50 -71)">
      {/* the upper, in your kit with your design */}
      <Path d={upper} fill={a} />
      <G clipPath={`url(#up${id})`}>
        {golden ? null : <DesignLayer design={look.design.key} w={100} h={100} b={b} acc={acc} />}
        {/* a sweeping side panel and the heel counter */}
        <Path d="M20 56 C36 50 56 50 84 54 L86 58 C60 55 38 56 18 61 Z" fill={golden ? gold[0] : acc} opacity={0.9} />
        <Path d="M12 30 L26 30 C24 40 24 52 26 62 L12 62 Z" fill={golden ? gold[2] : b} opacity={0.85} />
        <Path d={upper} fill={`url(#vol${id})`} />
      </G>
      <Path d={upper} fill="none" stroke="#000" strokeOpacity={0.5} strokeWidth={1} />
      {/* the collar, the tongue and laces */}
      <Path d="M26 31 C30 34 36 34 40 31" stroke="#0B0410" strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <Path d="M40 31 C44 32 48 36 50 38" stroke={golden ? gold[2] : b} strokeWidth={3} fill="none" strokeLinecap="round" />
      {[0, 1, 2, 3, 4].map((i) => (
        <G key={i}>
          <Path d={`M${45 + i * 5} ${36 + i * 2.2} L${50 + i * 5} ${40 + i * 2.2}`} stroke="#FFFFFF" strokeWidth={1.4} strokeLinecap="round" />
          <Ellipse cx={45 + i * 5} cy={36 + i * 2.2} rx={0.9} ry={0.9} fill={mat.metal[1]} />
        </G>
      ))}
      {/* the sole plate and studs */}
      <Path d="M14 61 L90 60 C91 64 88 66 82 66 L20 66 C16 66 14 64 14 61 Z" fill={golden ? gold[2] : b} stroke="#000" strokeOpacity={0.45} strokeWidth={0.8} />
      {[20, 30, 58, 68, 78].map((x) => <Path key={x} d={`M${x} 66 L${x + 5} 66 L${x + 4} 71 L${x + 1} 71 Z`} fill={mat.metal[1]} stroke={mat.metal[2]} strokeWidth={0.6} />)}
      <Path d="M18 40 C22 36 30 35 36 36" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={1.8} fill="none" strokeLinecap="round" />
      {golden || mat.sparkle ? <Path d={glint(84, 42, 5)} fill="#FFFFFF" /> : null}
      </G>
      {/* the plinth */}
      <Path d="M22 76 L78 76 L81 93 L19 93 Z" fill={`url(#wood${id})`} />
      <Rect x={20.5} y={77.5} width={59} height={2.6} fill={a0} />
      <Rect x={33} y={82} width={34} height={8} rx={1} fill={mat.metal[1]} stroke={mat.metal[2]} strokeWidth={0.6} />
      <SvgText x={50} y={88.3} fontSize={6.5} fontWeight="900" fill={mat.metal[2]} textAnchor="middle" letterSpacing={1}>{look.number ? `#${look.number}` : initials(name)}</SvgText>
    </Svg>
  );
}

/** Whichever art the look has; an animated kit shifts colour on it. */
export function Art({ name, look, size }: { name: string; look: Look; size: number }) {
  if (look.kit.cycle) return <Morph pairs={look.kit.cycle}>{(colors) => <ArtOnce name={name} look={{ ...look, kit: { ...look.kit, colors } }} size={size} />}</Morph>;
  return <ArtOnce name={name} look={look} size={size} />;
}
function ArtOnce({ name, look, size }: { name: string; look: Look; size: number }) {
  if (look.art.key === 'crest') return <Crest name={name} look={look} size={size} />;
  if (look.art.key === 'trophy') return <Trophy name={name} look={look} size={size} />;
  if (look.art.key === 'ball') return <Ball name={name} look={look} size={size} />;
  if (look.art.key === 'boot') return <Boot name={name} look={look} size={size} />;
  return <Shirt name={name} look={look} size={size} />;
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
      <SvgText x={50} y={63} fontSize={36} fontWeight="900" fill="#FFFFFF" textAnchor="middle" {...OUTLINE} strokeWidth={3} {...PAINT}>{initials(name)}</SvgText>
    </Svg>
  );
}
