// Reads what the builder needs from .env. Node's --env-file loads it, so no code here opens the file.

import { ShortsError } from './errors.ts';

export const CAP_NAME = 'SHORTS_MAX_USD_PER_SHORT';

export function readSetting(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name]?.trim();
  if (!value) throw new ShortsError(`${name} is missing. Add it to the .env file at the top of the repo.`);
  return value;
}

export type GeminiPlan = 'free' | 'paid';

/** Google's plan for our Gemini key. Without the line it is free, the plan where Google may train on what we send. */
export function readGeminiPlan(env: NodeJS.ProcessEnv): GeminiPlan {
  const plan = env.GEMINI_PLAN?.trim().toLowerCase() || 'free';
  if (plan !== 'free' && plan !== 'paid') throw new ShortsError('GEMINI_PLAN must be free or paid.');
  return plan;
}

/** The most one short may cost, in US dollars. */
export function readCap(env: NodeJS.ProcessEnv): number {
  const cap = Number(readSetting(env, CAP_NAME));
  if (!Number.isFinite(cap) || cap <= 0) throw new ShortsError(`${CAP_NAME} must be a number above 0, such as 0.50.`);
  return cap;
}
