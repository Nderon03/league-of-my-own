import { supabase } from './supabase';
import { isDemo } from './env';
import { demoQuery, demoRpc } from '@/demo/server';

const FRIENDLY: Record<string, string> = {
  locked: 'Too late. That one has kicked off.',
  teams_unknown: 'The teams for this one aren’t known yet.',
  invalid_score: 'Scores go from 0 to 20.',
  invalid_choice: 'That pick isn’t allowed here.',
  invalid_slot: 'That slot doesn’t exist.',
  no_such_match: 'That match has gone. Pull down to refresh.',
  no_such_category: 'That prediction has gone. Pull down to refresh.',
  invalid_code: 'That invite code does not exist.',
  too_many_groups: 'You’re in the maximum number of groups.',
  group_full: 'That group is full.',
  not_signed_in: 'Please sign in again.',
  host_only: 'Only the group’s host can do that.',
  not_a_member: 'You’re not in that group.',
  too_many_requests: 'Easy tiger. Try again in a minute.',
  invalid_name: 'That name won’t work. Try another.',
  out_of_order: 'Take the shots in order.',
  not_started: 'That shot hasn’t been taken yet.',
  already_answered: 'You’ve already taken that shot.',
  question_not_found: 'Today’s TOP BINS is still being set up. Pull down to refresh.',
  admins_only: 'Only the gaffer can do that.',
  not_friends: 'You can only battle your friends.',
  not_connected: 'You can only react to friends and people in your groups.',
  not_locked_yet: 'You can react once it’s locked.',
  already_battling: 'You’ve already got a battle on this week.',
  friend_busy: 'They’ve already got a battle on this week. Pick someone else.',
  call_closed: 'Half-time calls are open during the break only.',
  invalid_call: 'Pick home, away or level.',
  no_prediction: 'Make your prediction first.',
  bold_used: 'Your bold call for this round has already kicked off.',
};

export class AppError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

export function toAppError(e: unknown): AppError {
  const err = e as { message?: string; code?: string };
  const msg = err?.message ?? 'Something went wrong';
  const key = Object.keys(FRIENDLY).find((k) => msg.includes(k));
  return new AppError(key ?? err?.code ?? 'error', key ? FRIENDLY[key] : msg);
}

/** `schema` reaches a function in another schema of the shared project (e.g. 'public' for Sports Brain). */
export async function rpc<T = unknown>(fn: string, args?: Record<string, unknown>, opts?: { schema?: string }): Promise<T> {
  if (isDemo) {
    // the demo has no server, but behaves like it when you go offline
    if (typeof navigator !== 'undefined' && (navigator as { onLine?: boolean }).onLine === false) throw new TypeError('Failed to fetch');
    try { return (await demoRpc(fn, args ?? {})) as T; } catch (e) { throw toAppError(e); }
  }
  const { data, error } = await (opts?.schema ? supabase.schema(opts.schema) : supabase).rpc(fn, args ?? {});
  if (error) throw toAppError(error);
  return data as T;
}

export async function q<T = unknown>(p: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  if (isDemo) {
    try { return (await demoQuery(p as never)) as T; } catch (e) { throw toAppError(e); }
  }
  const { data, error } = await p;
  if (error) throw toAppError(error);
  return data as T;
}

export async function invoke<T = unknown>(name: string, body: Record<string, unknown>): Promise<T> {
  if (isDemo) {
    if (body.demo_simulate) return { log: [(await import('@/demo/store')).simulateMatchday()] } as T;
    return { log: ['demo mode: the Autopilot runs on the real server'] } as T;
  }
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    // the browser couldn't reach it at all: almost always "not deployed yet" (a missing function
    // answers without CORS headers, so the browser hides the real 404)
    if ((error as { name?: string }).name === 'FunctionsFetchError') {
      throw new AppError('unreachable', `Can't reach the ${name} function. Is it deployed? Run: npm run functions:deploy`);
    }
    const ctx = (error as { context?: Response }).context;
    const payload = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) : null;
    throw new AppError(payload?.error?.code ?? 'error', payload?.error?.message ?? error.message);
  }
  return data as T;
}
