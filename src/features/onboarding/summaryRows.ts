import type { IconName } from '@/components/Icon';

/** Presentation only: turns a summaryFacts() line into a list row (title, category, icon), as OnSummary draws it. */
export interface FactRow {
  title: string;
  category: string;
  icon: IconName;
  /** Warnings (doctor check, allergies) carry the signal colour. */
  signal: boolean;
}

const ICONS: Record<string, IconName> = {
  Goal: 'flag',
  Days: 'plan',
  Health: 'heart',
  Needs: 'mobility',
  Food: 'fuel',
  Weight: 'fuel',
  Motive: 'sparkles',
  'Longest run': 'run',
  'Longest ride': 'ride',
};

export function factRow(fact: string): FactRow {
  if (fact.startsWith('Born ')) return { title: fact, category: 'About you', icon: 'you', signal: false };
  if (fact.startsWith('Trains ')) return { title: fact, category: 'Training', icon: 'pulse', signal: false };
  if (fact.startsWith('Allergic to ')) return { title: fact.replace(/ \(hard rule\)$/, ''), category: 'Food · hard rule', icon: 'warning', signal: true };
  if (fact.endsWith('since the birth')) return { title: fact, category: 'Health', icon: 'heart', signal: false };
  const i = fact.indexOf(': ');
  if (i > 0) {
    const key = fact.slice(0, i);
    const rest = fact.slice(i + 2);
    if (key.startsWith('Longest')) return { title: `${key} ${rest}`, category: 'Fitness', icon: ICONS[key] ?? 'run', signal: false };
    const title = rest.charAt(0).toUpperCase() + rest.slice(1);
    return { title, category: key, icon: ICONS[key] ?? 'checkCircle', signal: key === 'Health' && rest.includes('doctor') };
  }
  return { title: fact, category: 'Your answers', icon: 'checkCircle', signal: false };
}
