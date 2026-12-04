/**
 * The art on a player card, drawn to look solid: the back of a shirt with your name and number,
 * a crest (a plain heater shield, never a club's), or a trophy. Your DESIGN (stripes, hoops, a
 * sash…) is painted on whichever you chose, in your kit's colours; the trims are your level's metal.
 * SVG only, so it looks the same everywhere and stays sharp at any size.
 */
import React, { useId } from 'react';
import Svg, { ClipPath, Defs, Ellipse, G, LinearGradient, Path, Polygon, Rect, Stop, Text as SvgText } from 'react-native-svg';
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

/**
 * The trophy changes with your level: a new piece of silverware every couple of levels, in that
 * level's metal, always on a plinth in your kit and design with your number on the plate.
 *  1 The Tankard   3 The Shield   5 Big Ears   7 The Jug   9 The Crown Cup   10 The Star
 */
export function Trophy({ name, look, size = 120 }: { name: string; look: ArtLook; size?: number }) {
  const id = useSvgId();
  const [a, b] = look.kit.colors;
  const acc = look.kit.accent;
  const mat = materialFor(look.level);
  const kind = trophyFor(look.level).from;
  const cup = `url(#cup${id})`;
  const gemCols = ['#FF2882', '#04F5FF', '#00FF85', '#F5C451', '#A78BFA', '#FFFFFF'];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id={`cup${id}`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={mat.metal[2]} />
          <Stop offset="0.3" stopColor={mat.metal[0]} />
          <Stop offset="0.6" stopColor={mat.metal[1]} />
          <Stop offset="1" stopColor={mat.metal[2]} />
        </LinearGradient>
        <LinearGradient id={`ice${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="0.35" stopColor="#BFE3FF" />
          <Stop offset="0.6" stopColor="#E9D5FF" />
          <Stop offset="1" stopColor="#7F95B5" />
        </LinearGradient>
        <ClipPath id={`pl${id}`}><Rect x={24} y={74} width={52} height={20} rx={2} /></ClipPath>
      </Defs>
      <Ellipse cx={50} cy={96} rx={30} ry={3} fill="#000" opacity={0.35} />

      {kind === 1 ? (
        /* The Tankard: a straight pot with one big handle */
        <G>
          <Path d="M64 26 C82 26 82 56 64 56" stroke={cup} strokeWidth={6} fill="none" />
          <Path d="M32 16 L66 16 L64 66 C64 70 34 70 34 66 Z" fill={cup} />
          <Ellipse cx={49} cy={16} rx={17} ry={3} fill={mat.metal[2]} />
          {[30, 44, 58].map((y) => <Path key={y} d={`M33.5 ${y} L65 ${y}`} stroke={mat.metal[2]} strokeWidth={1.2} opacity={0.6} />)}
          <Rect x={34} y={68} width={30} height={6} fill={cup} />
          <Path d="M38 20 L38 62" stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={2.5} strokeLinecap="round" />
        </G>
      ) : kind === 3 ? (
        /* The Shield: an engraved round salver on a stand */
        <G>
          <Ellipse cx={50} cy={36} rx={30} ry={30} fill={cup} />
          {[24, 18, 11].map((r) => <Ellipse key={r} cx={50} cy={36} rx={r} ry={r} fill="none" stroke={mat.metal[2]} strokeWidth={1.2} opacity={0.7} />)}
          <Polygon points={star(50, 36, 8)} fill={mat.metal[0]} stroke={mat.metal[2]} strokeWidth={0.8} />
          {Array.from({ length: 12 }, (_, i) => { const t = (i / 12) * Math.PI * 2; return <Ellipse key={i} cx={50 + Math.cos(t) * 27} cy={36 + Math.sin(t) * 27} rx={1.3} ry={1.3} fill={mat.metal[0]} />; })}
          <Path d="M44 66 L56 66 L60 74 L40 74 Z" fill={cup} />
          <Path d="M30 22 C34 14 42 9 50 8" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        </G>
      ) : kind === 5 ? (
        /* Big Ears: a wide cup with huge loop handles down to the base */
        <G>
          <Path d="M30 14 C4 8 2 56 40 60" stroke={cup} strokeWidth={5.5} fill="none" />
          <Path d="M70 14 C96 8 98 56 60 60" stroke={cup} strokeWidth={5.5} fill="none" />
          <Path d="M28 10 L72 10 C72 36 62 48 50 50 C38 48 28 36 28 10 Z" fill={cup} />
          <Ellipse cx={50} cy={10} rx={22} ry={3.2} fill={mat.metal[2]} />
          <Path d="M47 50 L53 50 L54 62 L46 62 Z" fill={cup} />
          <Path d="M34 62 L66 62 L70 74 L30 74 Z" fill={cup} />
          <Path d="M34 14 C34 28 38 38 44 44" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        </G>
      ) : kind === 7 ? (
        /* The Jug: a tall lidded urn, a ball on the lid */
        <G>
          <Path d="M33 30 C18 30 18 52 36 56" stroke={cup} strokeWidth={4.5} fill="none" />
          <Path d="M67 30 C82 30 82 52 64 56" stroke={cup} strokeWidth={4.5} fill="none" />
          <Path d="M36 20 L64 20 C70 34 70 50 60 60 L40 60 C30 50 30 34 36 20 Z" fill={cup} />
          <Path d="M34 18 L66 18 L62 12 L38 12 Z" fill={cup} />
          <Ellipse cx={50} cy={9} rx={6} ry={6} fill={mat.metal[0]} stroke={mat.metal[2]} strokeWidth={0.8} />
          <Path d="M47 6 L53 6 L55 10 L50 13 L45 10 Z" fill={mat.metal[2]} opacity={0.7} />
          <Path d="M33 38 L67 38" stroke={mat.metal[2]} strokeWidth={1.2} opacity={0.7} />
          <Path d="M42 60 L58 60 L60 66 L40 66 Z" fill={cup} />
          <Path d="M32 66 L68 66 L70 74 L30 74 Z" fill={cup} />
          <Path d="M39 24 C37 36 38 46 42 54" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        </G>
      ) : kind === 9 ? (
        /* The Crown Cup: a crowned cup set with jewels */
        <G>
          <Path d="M28 28 C12 28 12 50 34 54" stroke={cup} strokeWidth={5} fill="none" />
          <Path d="M72 28 C88 28 88 50 66 54" stroke={cup} strokeWidth={5} fill="none" />
          <Path d="M26 22 L74 22 C74 46 64 56 50 58 C36 56 26 46 26 22 Z" fill={cup} />
          <Path d="M28 22 L28 8 L37 15 L44 4 L50 13 L56 4 L63 15 L72 8 L72 22 Z" fill={cup} stroke={mat.metal[2]} strokeWidth={0.8} />
          {[[44, 4], [56, 4], [28, 8], [72, 8]].map(([x, y], i) => <Ellipse key={i} cx={x} cy={y} rx={2} ry={2} fill={gemCols[i]} stroke="#FFF" strokeWidth={0.5} />)}
          {Array.from({ length: 5 }, (_, i) => <Ellipse key={`g${i}`} cx={34 + i * 8} cy={34} rx={2.2} ry={2.8} fill={gemCols[i]} stroke="#FFF" strokeWidth={0.6} />)}
          <Rect x={46} y={58} width={8} height={8} fill={cup} />
          <Path d="M34 66 L66 66 L69 74 L31 74 Z" fill={cup} />
          <Path d="M33 26 C33 38 37 46 43 52" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        </G>
      ) : (
        /* The Star: a cut-crystal star on a column */
        <G>
          <Polygon points={star(50, 28, 26)} fill={`url(#ice${id})`} stroke="#FFFFFF" strokeWidth={1} />
          {Array.from({ length: 5 }, (_, i) => { const t = (Math.PI / 5) * i * 2 - Math.PI / 2; return <Path key={i} d={`M50 28 L${50 + Math.cos(t) * 26} ${28 + Math.sin(t) * 26}`} stroke="#FFFFFF" strokeWidth={0.8} opacity={0.8} />; })}
          <Polygon points={star(50, 28, 9)} fill="#FFFFFF" opacity={0.55} />
          <Path d="M45 46 L55 46 L57 66 L43 66 Z" fill={cup} />
          <Path d="M34 66 L66 66 L70 74 L30 74 Z" fill={cup} />
          <Path d={glint(30, 12, 5)} fill="#FFFFFF" />
        </G>
      )}

      {/* the plinth, in your kit */}
      <G clipPath={`url(#pl${id})`}>
        <Rect x={0} y={74} width={100} height={20} fill={a} />
        <DesignLayer design={look.design.key} w={100} h={100} b={b} acc={acc} />
      </G>
      <Rect x={30} y={79} width={40} height={10} rx={1} fill="#0B0410" opacity={0.8} />
      <SvgText x={50} y={87} fontSize={7.5} fontWeight="900" fill={mat.metal[0]} textAnchor="middle" letterSpacing={1}>{look.number ? `#${look.number}` : initials(name)}</SvgText>
      {mat.sparkle ? <><Path d={glint(78, 18, 5)} fill="#FFFFFF" /><Path d={glint(22, 46, 3.5)} fill="#FFFFFF" /></> : null}
    </Svg>
  );
}

/** A match ball: classic panels in your kit, your initials on a panel, your level's metal trim. */
export function Ball({ name, look, size = 120 }: { name: string; look: ArtLook; size?: number }) {
  const id = useSvgId();
  const [a, b] = look.kit.colors;
  const mat = materialFor(look.level);
  const panel = (cx: number, cy: number, r: number, rot: number) =>
    Array.from({ length: 5 }, (_, i) => { const t = rot + (i / 5) * Math.PI * 2; return `${cx + Math.cos(t) * r},${cy + Math.sin(t) * r}`; }).join(' ');
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <ClipPath id={`bl${id}`}><Ellipse cx={50} cy={48} rx={40} ry={40} /></ClipPath>
        <LinearGradient id={`sh${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.45} />
          <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0} />
          <Stop offset="1" stopColor="#000000" stopOpacity={0.45} />
        </LinearGradient>
      </Defs>
      <Ellipse cx={50} cy={95} rx={26} ry={3} fill="#000" opacity={0.35} />
      <G clipPath={`url(#bl${id})`}>
        <Rect x={0} y={0} width={100} height={100} fill="#F4F4F6" />
        <G opacity={0.9}><DesignLayer design={look.design.key} w={100} h={100} b={a} acc={b} /></G>
        <Polygon points={panel(50, 48, 14, -Math.PI / 2)} fill={b} stroke={mat.metal[2]} strokeWidth={1.2} />
        {Array.from({ length: 5 }, (_, i) => {
          const t = -Math.PI / 2 + (i / 5) * Math.PI * 2;
          return <Polygon key={i} points={panel(50 + Math.cos(t) * 34, 48 + Math.sin(t) * 34, 12, t + Math.PI / 5)} fill={b} stroke={mat.metal[2]} strokeWidth={1.2} />;
        })}
        {Array.from({ length: 5 }, (_, i) => {
          const t = -Math.PI / 2 + (i / 5) * Math.PI * 2;
          return <Path key={`s${i}`} d={`M${50 + Math.cos(t) * 14} ${48 + Math.sin(t) * 14} L${50 + Math.cos(t) * 22} ${48 + Math.sin(t) * 22}`} stroke={mat.metal[2]} strokeWidth={1.2} />;
        })}
        <Rect x={0} y={0} width={100} height={100} fill={`url(#sh${id})`} />
      </G>
      <Ellipse cx={50} cy={48} rx={40} ry={40} fill="none" stroke={mat.metal[1]} strokeWidth={2.5} />
      <SvgText x={50} y={53} fontSize={12} fontWeight="900" fill={inkOn(b)} textAnchor="middle">{initials(name)}</SvgText>
      <Ellipse cx={36} cy={30} rx={8} ry={5} fill="#FFFFFF" opacity={0.35} />
      {mat.sparkle ? <Path d={glint(80, 16, 5)} fill="#FFFFFF" /> : null}
    </Svg>
  );
}

/** The Golden Boot: a boot in your level's metal, studs and all, on a plinth in your kit. */
export function Boot({ name, look, size = 120 }: { name: string; look: ArtLook; size?: number }) {
  const id = useSvgId();
  const [a, b] = look.kit.colors;
  const mat = materialFor(Math.min(9, Math.max(7, look.level))); // it's the Golden Boot: always gold
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id={`bt${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={mat.metal[0]} />
          <Stop offset="0.45" stopColor={mat.metal[1]} />
          <Stop offset="1" stopColor={mat.metal[2]} />
        </LinearGradient>
        <ClipPath id={`pl${id}`}><Rect x={20} y={74} width={60} height={20} rx={2} /></ClipPath>
      </Defs>
      <Ellipse cx={50} cy={96} rx={32} ry={3} fill="#000" opacity={0.35} />
      {/* the boot, toe to the right */}
      <Path d="M24 30 C24 24 28 22 32 22 L48 22 C50 30 52 37 57 41 C68 43 80 45 87 51 C91 56 88 62 81 62 L24 62 C19 62 17 57 18 52 Z" fill={`url(#bt${id})`} stroke="#000" strokeOpacity={0.4} strokeWidth={1} />
      <Path d="M24 30 C24 24 28 22 32 22 L48 22 L48 26 L24 28 Z" fill={mat.metal[2]} opacity={0.55} />
      {[0, 1, 2, 3].map((i) => <Path key={i} d={`M${46 + i * 4} ${30 + i * 3} L${56 + i * 4} ${33 + i * 3}`} stroke={mat.metal[0]} strokeWidth={1.6} strokeLinecap="round" />)}
      <Path d="M18 52 C16 44 20 38 26 36" stroke={mat.metal[2]} strokeWidth={1.2} fill="none" opacity={0.7} />
      <Path d="M22 58 C40 56 62 56 84 58" stroke={mat.metal[2]} strokeWidth={1.2} fill="none" opacity={0.8} />
      {[26, 38, 56, 70].map((x) => <Rect key={x} x={x} y={62} width={4} height={5} rx={1} fill={mat.metal[2]} />)}
      <Path d="M28 32 C30 42 36 50 50 54" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      <Path d={glint(80, 40, 5)} fill="#FFFFFF" />
      <G clipPath={`url(#pl${id})`}>
        <Rect x={0} y={74} width={100} height={20} fill={a} />
        <DesignLayer design={look.design.key} w={100} h={100} b={b} acc={look.kit.accent} />
      </G>
      <Rect x={30} y={79} width={40} height={10} rx={1} fill="#0B0410" opacity={0.8} />
      <SvgText x={50} y={87} fontSize={7.5} fontWeight="900" fill={mat.metal[0]} textAnchor="middle" letterSpacing={1}>{look.number ? `#${look.number}` : initials(name)}</SvgText>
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
