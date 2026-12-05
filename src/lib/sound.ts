/**
 * League of My Own's sounds (built on the shared kit in sfx.ts), short and clean, for TOP BINS:
 *  - tick(): choosing an answer
 *  - kick(): the shot
 *  - net(run): top bins! a swish into the net and a chime that climbs with your run
 *  - bar(): off the bar: a bright metallic "ting" and a short "aww"
 *  - whistle(): the final whistle after your last shot
 * Phones get a matching vibration instead. Everything respects the Sounds setting.
 */
import { bonk, burst, buzz, chime, ding, tone } from './sfx';

export { setSoundsOn, soundsOn, tick } from './sfx';

export function kick() {
  buzz('light');
  tone(0, { f: 150, to: 60, dur: 0.1, gain: 0.4 });
  burst(0, { dur: 0.02, gain: 0.12, f: 3000, filter: 'highpass' });
}

/** Into the top corner: run = right answers in a row (1+). */
export function net(run = 1) {
  buzz('good');
  burst(0, { dur: 0.22, gain: 0.26, f: 2600, to: 700, q: 0.9 });
  chime(Math.min(1, 0.25 + (run - 1) * 0.2), 0.1);
}

export function bar() {
  buzz('bad');
  for (const [r, g, d] of [[1, 1, 0.55], [2.4, 0.5, 0.35], [3.9, 0.25, 0.2]] as const) tone(0, { f: 1320 * r, dur: d, gain: 0.12 * g });
  bonk(0.2);
}

export function whistle() {
  buzz('medium');
  // a referee's pea whistle: two short peeps with a trill
  for (const at of [0, 0.2]) {
    tone(at, { f: 2900, dur: 0.14, gain: 0.12, attack: 0.01 });
    tone(at, { f: 2960, dur: 0.14, gain: 0.08, attack: 0.01 });
  }
  ding(0.42, 1568, 0.08, 0.5);
}
