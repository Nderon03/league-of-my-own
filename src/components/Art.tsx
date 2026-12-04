/**
 * The art on a player card, drawn to look solid: the back of a shirt with your name and number,
 * a crest (a plain heater shield, never a club's), or a trophy. Your DESIGN (stripes, hoops, a
 * sash…) is painted on whichever you chose, in your kit's colours; the trims are your level's metal.
 * SVG only, so it looks the same everywhere and stays sharp at any size.
 */
import React, { useId } from 'react';
import Svg, { ClipPath, Defs, Ellipse, G, LinearGradient, Path, Polygon, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { materialFor, type Look } from '@/lib/cosmetics';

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

/** A trophy in your level's metal, on a plinth in your kit and design. */
export function Trophy({ name, look, size = 120 }: { name: string; look: ArtLook; size?: number }) {
  const id = useSvgId();
  const [a, b] = look.kit.colors;
  const acc = look.kit.accent;
  const mat = materialFor(look.level);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id={`cup${id}`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={mat.metal[2]} />
          <Stop offset="0.3" stopColor={mat.metal[0]} />
          <Stop offset="0.6" stopColor={mat.metal[1]} />
          <Stop offset="1" stopColor={mat.metal[2]} />
        </LinearGradient>
        <ClipPath id={`pl${id}`}><Rect x={24} y={74} width={52} height={20} rx={2} /></ClipPath>
      </Defs>
      <Ellipse cx={50} cy={96} rx={30} ry={3} fill="#000" opacity={0.35} />
      {/* handles */}
      <Path d="M28 18 C10 18 10 46 34 50" stroke={`url(#cup${id})`} strokeWidth={5} fill="none" />
      <Path d="M72 18 C90 18 90 46 66 50" stroke={`url(#cup${id})`} strokeWidth={5} fill="none" />
      {/* the cup */}
      <Path d="M26 10 L74 10 C74 40 64 52 50 54 C36 52 26 40 26 10 Z" fill={`url(#cup${id})`} />
      <Ellipse cx={50} cy={10} rx={24} ry={3.5} fill={mat.metal[2]} />
      <Rect x={46} y={54} width={8} height={10} fill={`url(#cup${id})`} />
      <Path d="M36 64 L64 64 L68 74 L32 74 Z" fill={`url(#cup${id})`} />
      {/* the plinth, in your kit */}
      <G clipPath={`url(#pl${id})`}>
        <Rect x={0} y={74} width={100} height={20} fill={a} />
        <DesignLayer design={look.design.key} w={100} h={100} b={b} acc={acc} />
      </G>
      <Rect x={30} y={79} width={40} height={10} rx={1} fill="#0B0410" opacity={0.8} />
      <SvgText x={50} y={87} fontSize={7.5} fontWeight="900" fill={mat.metal[0]} textAnchor="middle" letterSpacing={1}>{look.number ? `#${look.number}` : initials(name)}</SvgText>
      {/* shine */}
      <Path d="M34 14 C34 30 38 40 44 46" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      {Array.from({ length: mat.gems }, (_, i) => <Ellipse key={i} cx={34 + i * (32 / Math.max(1, mat.gems - 1))} cy={24} rx={2} ry={2.6} fill={['#FF2882', '#04F5FF', '#00FF85'][i % 3]} stroke="#FFF" strokeWidth={0.6} />)}
      {mat.sparkle ? <><Path d={glint(70, 16, 5)} fill="#FFFFFF" /><Path d={glint(30, 40, 3.5)} fill="#FFFFFF" /></> : null}
    </Svg>
  );
}

/** Whichever art the look has. */
export function Art({ name, look, size }: { name: string; look: Look; size: number }) {
  if (look.art.key === 'crest') return <Crest name={name} look={look} size={size} />;
  if (look.art.key === 'trophy') return <Trophy name={name} look={look} size={size} />;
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
