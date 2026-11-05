/**
 * Adaptive onboarding block (handoff §6.2 step 9): up to 6 questions from onboarding_bank.json, priority ≤ 20,
 * picked one at a time, deterministically by (priority, id) and each row's `applies` conditions.
 * Pure TypeScript (tested with jest).
 */
import bankJson from '../../../assets/pack/onboarding_bank.json';
import type { AthleteProfile, CurrentTraining, EventId, Need } from '@/domain/types';
import { EVENT_NAMES } from '@/domain/plan/engine';

export type AnswerValue = string | number | boolean | string[];

export interface BankOption {
  en: string;
  de: string;
  value: string;
}

export interface BankCondition {
  op: 'eq' | 'neq' | 'in' | 'nin' | 'exists' | 'missing' | 'lte' | 'gte';
  key: string;
  value?: unknown;
}

export interface BankQuestion {
  id: string;
  key: string;
  kind: 'single' | 'multi' | 'yesno' | 'number' | 'slider' | 'text';
  text_en: string;
  text_de: string;
  help_en: string | null;
  help_de: string | null;
  options: BankOption[] | null;
  unit: string | null;
  min_value: number | null;
  max_value: number | null;
  step_value: number | null;
  default_value: number | string | null;
  applies: { when?: BankCondition[]; events?: string[] };
  priority: number;
  fact_en: string | null;
}

export const BANK = bankJson as unknown as BankQuestion[];
export const ADAPTIVE_MAX = 6;
export const ADAPTIVE_PRIORITY_MAX = 20;

/** Profile needs as the bank spells them (PlanModel.swift). */
export const NEED_LABELS: Record<Need, string> = {
  prosthesis: 'Prosthesis or limb difference',
  wheelchair: 'Wheelchair user',
  low_vision: 'Blind or low vision',
  deaf: 'Deaf or hard of hearing',
  pregnant_postpartum: 'Pregnant or had a baby in the last year',
  injury: 'An injury that still bothers me',
  diabetes: 'Diabetes',
};

const TRAINING_LABELS: Record<CurrentTraining, string> = {
  none: 'Not at the moment',
  '1-2': '1–2 times a week',
  '3-4': '3–4 times a week',
  '5+': '5 or more times a week',
};

export function ageBand(age: number): string {
  if (age < 18) return '16–17';
  if (age < 30) return '18–29';
  if (age < 40) return '30–39';
  if (age < 50) return '40–49';
  if (age < 60) return '50–59';
  return '60+';
}

export interface AdaptiveContext {
  event?: EventId;
  values: Record<string, unknown>;
}

/** Facts the bank's conditions read, from the fixed steps plus the adaptive answers so far. */
export function contextFrom(p: Partial<AthleteProfile>, today: string, answers: Record<string, AnswerValue>): AdaptiveContext {
  const values: Record<string, unknown> = { ...answers };
  if (p.birthYear) {
    const age = Number(today.slice(0, 4)) - p.birthYear;
    values['profile.age'] = age;
    values['profile.age_band'] = ageBand(age);
  }
  if (p.needs) values['profile.needs'] = p.needs.map((n) => NEED_LABELS[n]);
  if (p.health) {
    const h = p.health;
    values['profile.health_flag'] = h.heartLungMetabolicCondition || h.chestPainFaintingPalpitations || h.heartOrBloodPressureMedicine;
  }
  if (p.currentTraining) values['profile.training_now'] = TRAINING_LABELS[p.currentTraining];
  return { event: p.event, values };
}

function matches(cond: BankCondition, values: Record<string, unknown>): boolean {
  const actual = values[cond.key];
  const list = Array.isArray(cond.value) ? (cond.value as unknown[]) : [cond.value];
  const has = (v: unknown) => (Array.isArray(actual) ? actual.includes(v) : actual === v);
  switch (cond.op) {
    case 'eq':
      return actual !== undefined && has(cond.value);
    case 'neq':
      return actual === undefined || !has(cond.value);
    case 'in':
      return actual !== undefined && list.some(has);
    case 'nin':
      return actual === undefined || !list.some(has);
    case 'exists':
      return actual !== undefined && actual !== null && !(Array.isArray(actual) && actual.length === 0);
    case 'missing':
      return actual === undefined || actual === null;
    case 'lte':
      return typeof actual === 'number' && actual <= Number(cond.value);
    case 'gte':
      return typeof actual === 'number' && actual >= Number(cond.value);
  }
}

export function applies(q: BankQuestion, ctx: AdaptiveContext): boolean {
  if (q.applies.events && q.applies.events.length > 0) {
    if (!ctx.event || !q.applies.events.includes(EVENT_NAMES[ctx.event])) return false;
  }
  return (q.applies.when ?? []).every((c) => matches(c, ctx.values));
}

const SORTED = BANK.filter((q) => q.priority <= ADAPTIVE_PRIORITY_MAX).sort((a, b) =>
  a.priority !== b.priority ? a.priority - b.priority : a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
);

/** The next question to ask, or undefined when the block is done (6 asked, or nothing else applies). */
export function nextQuestion(ctx: AdaptiveContext, askedKeys: readonly string[]): BankQuestion | undefined {
  if (askedKeys.length >= ADAPTIVE_MAX) return undefined;
  return SORTED.find((q) => !askedKeys.includes(q.key) && applies(q, ctx));
}

/** A one-line fact for the summary screen ("Sex for physiology: Female"). */
export function factLine(q: BankQuestion, answer: AnswerValue): string {
  const label = Array.isArray(answer)
    ? answer.map((v) => q.options?.find((o) => o.value === v)?.en ?? v).join(', ')
    : typeof answer === 'boolean'
      ? answer
        ? 'Yes'
        : 'No'
      : (q.options?.find((o) => o.value === answer)?.en ?? String(answer));
  const tpl = q.fact_en ?? `${q.text_en} {label}`;
  return tpl.replace('{label}', label).replace('{value}', String(answer));
}

export function questionByKey(key: string): BankQuestion | undefined {
  return BANK.find((q) => q.key === key);
}
