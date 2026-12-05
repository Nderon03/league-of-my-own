/**
 * The Dressing Room's card editor, in tabs: Art (shirt / crest / trophy and the design on it),
 * Colours, Scene (background + moving effect), Title and Details, every option a real preview. Anything locked can still be tried on (the preview says what opens it);
 * saving keeps only what you've unlocked.
 */
import { useMyClub } from '@/lib/bonuses';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { occasion } from '@/lib/occasions';
import { CRESTS, TROPHIES, crestFor, trophyFor } from '@/lib/cosmetics';
import { ARTS, DESIGNS, EFFECTS, KITS, NUMBER_LEVEL, PATTERNS, TAGLINE_MAX, TITLES, has, keepUnlocked, lockedChoices, nextUnlock, numberOk, titleEarned, tryOnLook, type CardChoices, type Look } from '@/lib/cosmetics';
import type { LevelInfo } from '@/lib/progress';
import type { Badge } from '@/lib/badges';
import { useCompTeams } from '@/lib/data';
import { PlayerCard } from './PlayerCard';
import { CardEffect, CardPattern } from './CardFx';
import { Art, Crest, Trophy } from './Art';
import { Button, Card, ErrorText, Input, Label, Mono, P, Row } from './ui';
import { c, font, radius, space } from '@/theme/tokens';

export function CardEditor({ name, username, info, streak, allBadges = [], showcase = [], occasions = [], saved, onSave }: {
  name: string; username: string; info: LevelInfo; streak: number; allBadges?: Badge[];
  /** the badges you show on your card (keys, up to SHOWCASE_MAX) */
  showcase?: string[];
  /** the real occasions you've played (lib/occasions), which open the limited items */
  occasions?: { key: string; tier: string }[];
  saved: CardChoices; onSave: (choices: CardChoices, showcase: string[]) => Promise<void>;
}) {
  const [draft, setDraft] = useState<CardChoices>(saved);
  const [num, setNum] = useState(saved.shirt_number ? String(saved.shirt_number) : '');
  const [find, setFind] = useState('');
  const [width, setWidth] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [tab, setTab] = useState<Tab>('art');
  const [shown, setShown] = useState<string[]>(showcase.filter((k) => allBadges.some((b) => b.key === k && b.tier)));
  const badges = shown.map((k) => allBadges.find((b) => b.key === k)).filter((b): b is Badge => !!b && !!b.tier);
  const toggleBadge = (key: string) => setShown((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key].slice(-SHOWCASE_MAX)));
  // a level you're previewing from a cabinet (your crest or trophy at that level), or null for yours
  const [peek, setPeek] = useState<number | null>(null);
  const teams = useCompTeams('PL');
  const clTeams = useCompTeams('CL');
  const set = (patch: CardChoices) => setDraft((d) => ({ ...d, ...patch }));
  const n = num ? Number(num) : null;
  const numberProblem = num && (!Number.isInteger(n) || n! < 1 || n! > 99) ? 'Pick 1–99' : null;
  const chosen: CardChoices = { ...draft, shirt_number: numberProblem ? null : n };
  // the preview shows exactly what you picked, locked or not
  // tried-on picks show as chosen; the metal and finish are your real level's
  const look = { ...tryOnLook(chosen), level: peek ?? info.level };
  const mine = { ...look, level: info.level };
  const earned = [...allBadges, ...occasions];
  const locked = lockedChoices(chosen, info.level, earned);
  const toSave = keepUnlocked({ ...chosen, tagline: draft.tagline?.trim() || null }, saved, info.level, earned);
  const norm = (x: CardChoices) => JSON.stringify(Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v ?? null]).sort()));
  const changed = norm(toSave) !== norm(saved) || shown.join() !== showcase.filter((k) => allBadges.some((b) => b.key === k && b.tier)).join();
  const next = nextUnlock(info.level);
  const allTeams = [...teams.data, ...clTeams.data.filter((t) => !teams.data.some((x) => x.id === t.id))];
  const matches = find.trim().length >= 2 ? allTeams.filter((d) => `${d.name} ${d.short_name}`.toLowerCase().includes(find.trim().toLowerCase())).slice(0, 8) : [];
  const fav = allTeams.find((d) => d.id === draft.fav_team);

  async function save() {
    setError(null);
    setBusy(true);
    try {
      await onSave(toSave, shown);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: space(3) }}>
      <View onLayout={(e) => setWidth(Math.min(560, e.nativeEvent.layout.width))} style={{ alignItems: 'center' }}>
        {width ? <PlayerCard width={width} name={name} username={username} look={look} info={info} streak={streak} badges={badges} favTeamName={fav?.short_name} /> : null}
      </View>
      {locked.length || peek ? (
        <View style={{ gap: space(2), backgroundColor: c.pushSoft, borderColor: c.push, borderWidth: 1, borderRadius: radius.md, padding: space(3) }}>
          <Row gap={2}>
            <Ionicons name="eye-outline" size={16} color={c.push} />
            <Text style={{ fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 1, color: c.push }}>TRYING IT ON</Text>
          </Row>
          {peek ? <P style={{ fontSize: 13 }}>The {look.art.key === 'trophy' ? `${trophyFor(peek).name} trophy` : `${crestFor(peek).name} crest`} <Text style={{ color: c.muted }}>· {peek > info.level ? `unlocks at level ${peek}` : `from level ${peek}`}</Text></P> : null}
          {locked.map((l) => <P key={l.field} style={{ fontSize: 13 }}>{l.name} <Text style={{ color: c.muted }}>· {l.why.startsWith('level') ? 'unlocks at' : l.why.endsWith('badge') ? 'earned with a' : 'earned by'} {l.why}</Text></P>)}
          <Row gap={2} style={{ flexWrap: 'wrap' }}>
            <Button small variant="secondary" icon="arrow-undo" title="Back to my look" onPress={() => { const back = keepUnlocked(chosen, saved, info.level, earned); setPeek(null); setDraft(back); setNum(back.shirt_number ? String(back.shirt_number) : ''); }} />
          </Row>
          <P faint style={{ fontSize: 12 }}>Everyone else sees your card without these until you unlock them. Saving keeps your unlocked picks.</P>
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', gap: space(1.5) }} accessibilityRole="tablist">
        {TABS.map((t) => {
          const on = tab === t.key;
          return (
            <Pressable key={t.key} onPress={() => setTab(t.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label}
              style={{ flex: 1, alignItems: 'center', gap: 3, paddingVertical: space(2.5), borderRadius: radius.md, borderWidth: on ? 2 : 1, borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primarySoft : c.surface }}>
              <Ionicons name={t.icon as never} size={18} color={on ? c.text : c.muted} />
              <Text style={{ fontFamily: font.bodySemi, fontSize: 11, color: on ? c.text : c.muted }}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Card style={{ gap: space(4) }}>
        {tab === 'art' ? (
          <>
            <Section title="Show on your card">
              <Grid cols={3}>
                {ARTS.map((x) => {
                  const lk = { ...look, art: x };
                  return (
                    <Tile key={x.key} name={x.name} on={look.art.key === x.key} locked={x.unlock > info.level} why={`LVL ${x.unlock}`} onPress={() => set({ card_art: x.key })} height={84}>
                      <ArtPreview look={lk} name={name} big />
                    </Tile>
                  );
                })}
              </Grid>
            </Section>
            {look.art.key === 'trophy' ? (
              <Section title="Trophy cabinet" hint="Your trophy changes as you level up. Each one is its own piece of silverware. Tap one to see it on your card.">
                <Grid cols={3}>
                  {TROPHIES.map((t) => {
                    const got = info.level >= t.from;
                    const now = trophyFor(info.level).from === t.from;
                    const viewing = peek ? trophyFor(peek).from === t.from : now;
                    return (
                      <Pressable key={t.from} onPress={() => setPeek(now ? null : t.from)} accessibilityRole="button" accessibilityLabel={`Preview ${t.name}`} style={{ alignItems: 'center', gap: 2, padding: space(1.5), borderRadius: radius.md, borderWidth: viewing ? 2 : 1, borderColor: viewing ? (now ? c.gold : c.push) : c.border, backgroundColor: c.surfaceAlt, opacity: got || viewing ? 1 : 0.6 }}>
                        <Trophy name={name} look={mine} kind={t.from} size={64} />
                        <Text style={{ fontFamily: font.bodySemi, fontSize: 11.5, color: c.text, textAlign: 'center' }} numberOfLines={1}>{t.name.replace(/^The /, '')}</Text>
                        <Text style={{ fontFamily: font.mono, fontSize: 11, color: now ? c.gold : viewing ? c.push : c.faint }}>{now ? 'YOURS NOW' : viewing ? 'PREVIEWING' : got ? 'EARNED' : `LVL ${t.from}`}</Text>
                      </Pressable>
                    );
                  })}
                </Grid>
              </Section>
            ) : null}
            {look.art.key === 'crest' ? (
              <Section title="Crest cabinet" hint="Your crest takes a grander shape every couple of levels, and wins a star for every level. Tap one to see it on your card.">
                <Grid cols={3}>
                  {CRESTS.map((t) => {
                    const got = info.level >= t.from;
                    const now = crestFor(info.level).from === t.from;
                    const viewing = peek ? crestFor(peek).from === t.from : now;
                    return (
                      <Pressable key={t.from} onPress={() => setPeek(now ? null : t.from)} accessibilityRole="button" accessibilityLabel={`Preview ${t.name}`} style={{ alignItems: 'center', gap: 2, padding: space(1.5), borderRadius: radius.md, borderWidth: viewing ? 2 : 1, borderColor: viewing ? (now ? c.gold : c.push) : c.border, backgroundColor: c.surfaceAlt, opacity: got || viewing ? 1 : 0.6 }}>
                        <Crest name={name} look={{ ...mine, level: now ? info.level : t.from }} kind={t.from} size={64} />
                        <Text style={{ fontFamily: font.bodySemi, fontSize: 11.5, color: c.text, textAlign: 'center' }} numberOfLines={1}>{t.name}</Text>
                        <Text style={{ fontFamily: font.mono, fontSize: 11, color: now ? c.gold : viewing ? c.push : c.faint }}>{now ? 'YOURS NOW' : viewing ? 'PREVIEWING' : got ? 'EARNED' : `LVL ${t.from}`}</Text>
                      </Pressable>
                    );
                  })}
                </Grid>
              </Section>
            ) : null}
            {look.art.key !== 'trophy' ? (
            <Section title={`${look.art.name} design`} hint={`Your design goes on your ${look.art.name.toLowerCase()}, in your kit's colours.`}>
              <Grid cols={4}>
                {DESIGNS.map((h) => (
                  <Tile key={h.key} name={h.name} on={look.design.key === h.key} locked={h.unlock > info.level} why={`LVL ${h.unlock}`} onPress={() => set({ crest: h.key })} height={56}>
                    <ArtPreview look={{ ...look, design: h }} name={name} />
                  </Tile>
                ))}
              </Grid>
            </Section>
            ) : null}
          </>
        ) : null}

        {tab === 'colours' ? (
          <Section title="Kit" hint="Your colours, everywhere: the card, your art and your badge in every table.">
            <Grid cols={4}>
              {KITS.map((l) => (
                <Tile key={l.key} name={l.name} on={look.kit.key === l.key} locked={!has(l, info.level, earned)} why={l.occasion ? 'LIMITED' : `LVL ${l.unlock}`} event={!!l.occasion} onPress={() => set({ kit: l.key })} height={56}>
                  <ArtPreview look={{ ...look, kit: l }} name={name} />
                </Tile>
              ))}
            </Grid>
          </Section>
        ) : null}

        {tab === 'scene' ? (
          <>
            <Section title="Background">
              <Grid cols={4}>
                {PATTERNS.map((x) => (
                  <Tile key={x.key} name={x.name} on={look.pattern.key === x.key} locked={!has(x, info.level, earned)} why={x.occasion ? 'LIMITED' : `LVL ${x.unlock}`} event={!!x.occasion} onPress={() => set({ card_pattern: x.key })} height={48}>
                    <MiniCard look={{ ...look, pattern: x, effect: EFFECTS[0] }} />
                  </Tile>
                ))}
              </Grid>
            </Section>
            <Section title="Effect" hint="These move on your card (they stay still if your phone asks for less motion).">
              <Grid cols={4}>
                {EFFECTS.map((x) => (
                  <Tile key={x.key} name={x.name} on={look.effect.key === x.key} locked={!has(x, info.level, earned)} why={x.occasion ? 'LIMITED' : `LVL ${x.unlock}`} event={!!x.occasion} onPress={() => set({ card_effect: x.key })} height={48}>
                    <MiniCard look={{ ...look, effect: x }} />
                  </Tile>
                ))}
              </Grid>
            </Section>
          </>
        ) : null}

        {tab === 'title' ? (
          <Section title="Title" hint="Shown under your name. Earned with badges and levels.">
            <View style={{ gap: space(2) }}>
              {[null, ...TITLES].map((t) => {
                const on = (look.title?.key ?? null) === (t?.key ?? null);
                const lockedT = t ? !titleEarned(t, info.level, earned) : false;
                const why = !t ? '' : t.occasion ? occasion(t.occasion)?.how ?? '' : t.level ? `level ${t.level}` : `${t.tier} ${allBadges.find((b) => b.key === t.badge)?.name ?? ''} badge`;
                return (
                  <Pressable key={t?.key ?? 'none'} onPress={() => set({ card_title: t?.key ?? null })} accessibilityRole="button" accessibilityState={{ selected: on }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), padding: space(3), borderRadius: radius.md, borderWidth: on ? 2 : 1, borderColor: on ? (lockedT ? c.push : c.text) : c.border, backgroundColor: c.surfaceAlt, opacity: lockedT && !on ? 0.6 : 1 }}>
                    <View style={{ flex: 1, gap: 4, alignItems: 'flex-start' }}>
                      {t ? (
                        <View style={{ borderWidth: 1, borderColor: c.gold, backgroundColor: 'rgba(18,8,24,0.55)', paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.sm }}>
                          <Text style={{ fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1, color: c.gold }}>★ {t.name.toUpperCase()}</Text>
                        </View>
                      ) : <Text style={{ fontFamily: font.bodySemi, fontSize: 13, color: c.muted }}>No title</Text>}
                      {lockedT ? <Row gap={1}><Ionicons name="lock-closed" size={10} color={on ? c.push : c.faint} /><Text style={{ fontFamily: font.body, fontSize: 11.5, color: on ? c.push : c.faint }}>Earned by {why.replace(/^level/, 'reaching level').replace(/badge$/, 'badge')}</Text></Row> : null}
                    </View>
                    {!lockedT && t ? <Ionicons name="checkmark-circle" size={16} color={on ? c.good : c.faint} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </Section>
        ) : null}

        {tab === 'badges' ? (
          <Section title="Badges on your card" hint={`Tap up to ${SHOWCASE_MAX} earned badges to show them on your card, your profile and your card peek. A fourth replaces the oldest.`}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
              {[...allBadges].sort((a, b) => Number(!!b.tier) - Number(!!a.tier)).map((b) => {
                const on = shown.includes(b.key);
                return (
                  <Pressable key={b.key} disabled={!b.tier} onPress={() => toggleBadge(b.key)} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !b.tier }}
                    accessibilityLabel={`${b.name}${b.tier ? `, ${b.tier}` : ', not earned yet'}${on ? ', on your card' : ''}`}
                    style={{ flexBasis: '47%', flexGrow: 1, backgroundColor: on ? c.surface : c.surfaceAlt, borderRadius: radius.md, borderWidth: on ? 2 : 1, borderColor: on ? b.color : b.tier ? `${b.color}66` : c.border, padding: space(2.5), gap: 3, opacity: b.tier ? 1 : 0.5 }}>
                    <Row gap={2}>
                      <Ionicons name={b.icon as never} size={16} color={b.tier ? b.color : c.faint} />
                      <Text style={{ fontFamily: font.bodySemi, fontSize: 13, color: c.text, flex: 1 }} numberOfLines={1}>{b.name}</Text>
                      {b.tier ? <Ionicons name={on ? 'checkmark-circle' : 'add-circle-outline'} size={16} color={on ? c.good : c.faint} /> : <Ionicons name="lock-closed" size={12} color={c.faint} />}
                    </Row>
                    <Text style={{ fontFamily: font.body, fontSize: 11.5, color: c.muted }} numberOfLines={1}>{b.tier ? `${b.tier} · ` : ''}{b.progress}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={{ fontFamily: font.mono, fontSize: 11, color: c.faint }}>{shown.length}/{SHOWCASE_MAX} ON YOUR CARD</Text>
          </Section>
        ) : null}

        {tab === 'details' ? (
          <>
            <Row gap={3} style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 96 }}>
                <Input label="Shirt no." value={num} onChangeText={(t) => setNum(t.replace(/[^0-9]/g, '').slice(0, 2))} placeholder="23" keyboardType="number-pad" maxLength={2} />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Terrace chant" value={draft.tagline ?? ''} onChangeText={(t) => set({ tagline: t.slice(0, TAGLINE_MAX) })} placeholder="We'll never tire of this" maxLength={TAGLINE_MAX} />
              </View>
            </Row>
            {numberProblem ? <P style={{ fontSize: 12.5, color: c.caution, marginTop: -space(2) }}>{numberProblem}</P> : <P faint style={{ fontSize: 12, marginTop: -space(2) }}>The 10 is earned at level {NUMBER_LEVEL[10]}, the 7 at level {NUMBER_LEVEL[7]}.{n && !numberOk(n, info.level) ? ' Not yours yet!' : ''}</P>}
            <View style={{ gap: space(2) }}>
              <Label>The club you support</Label>
              <ClubNote />
              {fav ? (
                <Row gap={2}>
                  <Ionicons name="heart" size={14} color={c.primary} />
                  <P style={{ flex: 1 }}>{fav.name}</P>
                  <Pressable onPress={() => set({ fav_team: null })} hitSlop={8}><P muted style={{ fontSize: 12.5 }}>Change</P></Pressable>
                </Row>
              ) : (
                <>
                  <Input value={find} onChangeText={setFind} placeholder="Type a club…" />
                  {matches.length ? (
                    <Row gap={2} style={{ flexWrap: 'wrap' }}>
                      {matches.map((d) => (
                        <Pressable key={d.id} onPress={() => { set({ fav_team: d.id }); setFind(''); }} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, paddingHorizontal: 10, paddingVertical: 5 }}>
                          <Text style={{ fontFamily: font.bodySemi, fontSize: 12.5, color: c.text }}>{d.short_name}</Text>
                        </Pressable>
                      ))}
                    </Row>
                  ) : null}
                </>
              )}
            </View>
          </>
        ) : null}

        {next ? (
          <Row gap={2} style={{ backgroundColor: c.goldSoft, padding: space(3), borderRadius: radius.md }}>
            <Ionicons name="lock-open-outline" size={16} color={c.gold} />
            <P style={{ flex: 1, fontSize: 13 }}>Level {next.level} unlocks: <Text style={{ fontFamily: font.bodySemi }}>{next.items.join(', ')}</Text></P>
            <Mono size={11} color={c.gold}>{info.level < next.level ? `${(info.toNext).toLocaleString()} XP+` : ''}</Mono>
          </Row>
        ) : <P style={{ fontSize: 13, color: c.gold }}>Everything's unlocked. Club Legend.</P>}

        <Button title={locked.length ? 'Save my unlocked picks' : 'Save my card'} icon="checkmark" onPress={save} loading={busy} disabled={!changed || !!numberProblem} />
        <ErrorText error={error} />
      </Card>
    </View>
  );
}

type Tab = 'art' | 'colours' | 'scene' | 'title' | 'badges' | 'details';
const SHOWCASE_MAX = 3;
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'art', label: 'Art', icon: 'brush' },
  { key: 'colours', label: 'Colours', icon: 'color-palette' },
  { key: 'scene', label: 'Scene', icon: 'image' },
  { key: 'title', label: 'Title', icon: 'ribbon' },
  { key: 'badges', label: 'Badges', icon: 'medal' },
  { key: 'details', label: 'Details', icon: 'create' },
];

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space(2) }}>
      <Label>{title}</Label>
      {hint ? <P faint style={{ fontSize: 12, marginTop: -space(1) }}>{hint}</P> : null}
      {children}
    </View>
  );
}

/** how wide each tile is, so previews can size themselves to fit */
const TileWidth = React.createContext(80);

/** Tiles in columns; on narrow phones it drops columns so nothing is cramped (tiles stay ≥ 76px). */
function Grid({ cols, children }: { cols: number; children: React.ReactNode }) {
  const [w, setW] = useState(0);
  const gap = space(2);
  const fit = w ? Math.max(2, Math.min(cols, Math.floor((w + gap) / (76 + gap)))) : cols;
  const tileW = w ? Math.floor((w - gap * (fit - 1)) / fit) : 0;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
      <TileWidth.Provider value={tileW}>
        {tileW ? React.Children.map(children, (ch) => <View style={{ width: tileW }}>{ch}</View>) : null}
      </TileWidth.Provider>
    </View>
  );
}

/** One option: a real preview, its name, and (if locked) what opens it. Locked ones can still be tried on. */
function Tile({ name, on, locked, why, event, onPress, height, children }: { name: string; on: boolean; locked: boolean; why: string; event?: boolean; onPress: () => void; height: number; children: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${name}${locked ? `, locked: tap to try it on (${why})` : ''}`}
      style={({ pressed }) => ({ borderRadius: radius.md, borderWidth: on ? 2 : 1, borderColor: on ? (locked ? c.push : c.text) : event ? `${c.gold}99` : c.border, backgroundColor: event ? c.goldSoft : c.surfaceAlt, padding: space(1.5), gap: 4, alignItems: 'center', opacity: locked && !on ? 0.62 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <View style={{ height, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' }}>{children}</View>
      <Text style={{ fontFamily: font.bodySemi, fontSize: 11, color: on ? c.text : c.muted, textAlign: 'center' }} numberOfLines={1}>{name}</Text>
      {locked || event ? (
        <Row gap={1}>
          {locked ? <Ionicons name="lock-closed" size={9} color={on ? c.push : c.faint} /> : null}
          <Text style={{ fontFamily: font.mono, fontSize: 11, color: event ? c.gold : on ? c.push : c.faint }} numberOfLines={1}>{event && !locked ? '★ LIMITED' : why}</Text>
        </Row>
      ) : null}
      {on ? <View style={{ position: 'absolute', top: 4, right: 4 }}><Ionicons name="checkmark-circle" size={15} color={locked ? c.push : c.good} /></View> : null}
    </Pressable>
  );
}

/** Your chosen art (shirt / crest / trophy) in a given look, sized for a tile. */
function ArtPreview({ look, name, big }: { look: Look; name: string; big?: boolean }) {
  const room = React.useContext(TileWidth) - space(3);
  return <Art name={name} look={look} size={Math.min(big ? 80 : 54, room)} />;
}

/** A tiny card: your kit with a background and (moving) effect. */
function MiniCard({ look }: { look: Look }) {
  const w = Math.min(74, React.useContext(TileWidth) - space(3));
  const h = Math.round(w * 0.62);
  return (
    <View style={{ width: w, height: h, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: look.kit.colors[1] }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: h * 0.55, backgroundColor: look.kit.colors[0], opacity: 0.85 }} />
      <CardPattern look={look} width={w} height={h} />
      <CardEffect look={look} width={w} height={h} />
    </View>
  );
}

/** Your club scores double: when it counts from, and when it can next change. */
function ClubNote() {
  const club = useMyClub();
  const next = club.data?.next_change ? Date.parse(club.data.next_change) : 0;
  return (
    <P faint style={{ fontSize: 12, marginTop: -space(1) }}>
      Your club’s games score double points (you never lose points for it). You can switch club once every 30 days.
      {next > Date.now() ? ` Next switch from ${new Date(next).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}.` : ''}
    </P>
  );
}
