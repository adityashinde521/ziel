import type { CompletionRequest } from '@/ai/coachModel';

import {
  ageBand,
  clearPersonalValues,
  countPersonal,
  personalValuesOf,
  raceInWeeks,
  redactPersonal,
  registerPersonalValues,
  renderFacts,
  sanitizeForCloud,
  sanitizeWithReport,
  toSanitizedFacts,
  FACT_KEYS,
} from './sanitizer';
import type { AthleteProfile, Plan, ReadinessResult } from './types';

const TODAY = new Date(2026, 10, 7); // Sat 7 Nov 2026

/** Synthetic personas. Every personal value here must be absent from the sanitised payload. */
interface Persona {
  name: string;
  email: string;
  phone: string;
  street: string;
  postcodeCity: string;
  iban?: string;
  profile: Partial<AthleteProfile> & Pick<AthleteProfile, 'birthYear' | 'raceDate' | 'event'>;
  chat: string;
}

const PERSONAS: Persona[] = [
  {
    name: 'Lena Hoffmann',
    email: 'lena.hoffmann@gmail.com',
    phone: '+49 176 12345678',
    street: 'Hauptstraße 12',
    postcodeCity: '20095 Hamburg',
    profile: { birthYear: 1992, raceDate: '2027-04-26', event: 'marathon', weightKg: 62, motive: 'finish before my dad turns seventy', dislikes: ['olives', 'mushrooms'] },
    chat: 'Hi, my name is Lena, my race is on 26.04.2027 in Hamburg. Mail me at lena.hoffmann@gmail.com',
  },
  {
    name: 'Mia Krüger',
    email: 'mia.krueger@web.de',
    phone: '0176 9876543',
    street: 'Am Wiesenweg 5',
    postcodeCity: '24103 Kiel',
    profile: { birthYear: 1988, raceDate: '2027-03-01', event: 'olympic_triathlon', weightKg: 58, motive: 'prove to myself I can do it', dislikes: ['coconut'] },
    chat: 'Ich heiße Mia. Ich bin 38 Jahre alt und wohne Am Wiesenweg 5, 24103 Kiel. Ruf mich an: 0176 9876543',
  },
  {
    name: 'Jonas Becker',
    email: 'jonas@becker-family.de',
    phone: '+49 30 1234567',
    street: 'Lindenallee 7',
    postcodeCity: '10115 Berlin',
    profile: { birthYear: 1979, raceDate: '2027-05-23', event: 'half_marathon', weightKg: 84, motive: 'lose the belly before the wedding', dislikes: ['beetroot'] },
    chat: 'I was born in 1979 and weigh 84 kg. My resting HR is 58 these days. Race is May 23, 2027.',
  },
  {
    name: 'Aylin Demir',
    email: 'aylin.demir@outlook.com',
    phone: '0049 221 5550123',
    street: 'Rheinufer 3',
    postcodeCity: '50667 Köln',
    profile: { birthYear: 2008, raceDate: '2027-02-14', event: '10k', motive: 'beat my older brother', dislikes: ['spinach'] },
    chat: "I'm 18 years old, write to aylin.demir@outlook.com or call 0049 221 5550123.",
  },
  {
    name: 'Peter Schulz',
    email: 'p.schulz@t-online.de',
    phone: '089 12345678',
    street: 'Marienplatz 1',
    postcodeCity: '80331 München',
    iban: 'DE89 3704 0044 0532 0130 00',
    profile: { birthYear: 1964, raceDate: '2027-09-26', event: 'marathon', weightKg: 77, motive: 'stay healthy for my grandchildren', dislikes: ['fish sauce'] },
    chat: 'Jahrgang 1964. Refund to DE89 3704 0044 0532 0130 00 please. Blood pressure 135/85.',
  },
  {
    name: 'Sophie Wagner',
    email: 'sophie.w@posteo.de',
    phone: '+43 660 1234567',
    street: 'Gartengasse 9',
    postcodeCity: '1050 Wien',
    profile: { birthYear: 1996, raceDate: '2027-04-11', event: 'hyrox', weightKg: 66, motive: 'feel strong after pregnancy', dislikes: ['tofu'], needs: ['pregnant_postpartum'], postpartumMonths: 7 },
    chat: 'Baby was born 03/02/2026. HRV 42 ms this week. Race on 11. April 2027.',
  },
  {
    name: 'Tom Richter',
    email: 'tom.richter@company.com',
    phone: '+44 20 7946 0958',
    street: '221B Baker Street',
    postcodeCity: 'NW1 6XE London',
    profile: { birthYear: 1985, raceDate: '2027-04-25', event: 'marathon', weightKg: 72, motive: 'raise money for my mum’s charity', dislikes: ['bananas'] },
    chat: 'Call me Tom. I live at 221B Baker Street, NW1 6XE. Race April 25th, 2027.',
  },
  {
    name: 'Fatima Yilmaz',
    email: 'fatima.y@icloud.com',
    phone: '0151 23456789',
    street: 'Königstraße 44',
    postcodeCity: '70173 Stuttgart',
    profile: { birthYear: 1990, raceDate: '2027-06-13', event: 'sprint_triathlon', weightKg: 61, motive: 'learn to swim properly', dislikes: ['pork'], allergens: ['nuts'], diet: 'omnivore' },
    chat: 'Mein Name ist Fatima Yilmaz, geboren 1990, Handy 0151 23456789, Königstraße 44.',
  },
  {
    name: 'Karl Neumann',
    email: 'karl.neumann@gmx.net',
    phone: '+49 351 4445556',
    street: 'Elbchaussee 120',
    postcodeCity: '01067 Dresden',
    profile: { birthYear: 1958, raceDate: '2027-08-15', event: 'cycling', weightKg: 79, motive: 'ride the alps one more time', dislikes: ['energy gels'], needs: ['diabetes'] },
    chat: "I'm 68, ride 3x a week, ruhepuls 52. Postcode 01067. Event 15.08.27.",
  },
  {
    name: 'Emma Schmidt',
    email: 'emma_schmidt@yahoo.de',
    phone: '0711 9988776',
    street: 'Schillerstr. 8',
    postcodeCity: '70178 Stuttgart',
    profile: { birthYear: 2001, raceDate: '2027-10-10', event: '5k', weightKg: 55, motive: 'run with my sister', dislikes: ['lentils', 'celery'], needs: ['low_vision'] },
    chat: 'My email: emma_schmidt@yahoo.de. Date of race 2027-10-10, Schillerstr. 8, 70178 Stuttgart.',
  },
  {
    name: 'Noah Weber',
    email: 'noah@weber.io',
    phone: '+49 40 3001234',
    street: 'Mühlenweg 21a',
    postcodeCity: '22767 Hamburg',
    profile: { birthYear: 1999, raceDate: '2027-04-26', event: 'marathon', weightKg: 70, motive: 'qualify for Boston someday', dislikes: ['quinoa'], needs: ['prosthesis'] },
    chat: 'Noah here, Mühlenweg 21a. Heart rate 172 on the hill. Next race: 26 April.',
  },
];

function makeProfile(p: Persona['profile']): AthleteProfile {
  return {
    language: 'en',
    currentTraining: '3-4',
    longestKm: 14,
    trainingDays: [1, 3, 5, 6],
    sessionsPerWeek: 4,
    timeOfDay: 'morning',
    health: { heartLungMetabolicCondition: false, chestPainFaintingPalpitations: false, heartOrBloodPressureMedicine: false },
    needs: [],
    allergens: [],
    diet: 'vegetarian',
    dislikes: [],
    adaptive: {},
    createdAt: '2026-11-01T08:00:00.000Z',
    ...p,
  };
}

function makePlan(profile: AthleteProfile): Plan {
  return {
    id: 'p1',
    version: 1,
    anchorDate: '2026-11-02',
    raceDate: profile.raceDate,
    event: profile.event,
    level: 'intermediate',
    sessions: [
      { id: 's1', date: '2026-11-07', week: 1, phase: 'base', discipline: 'run', title: 'Easy run', minutes: 45, intensity: 'easy', key: false, sourceIds: [], status: 'planned' },
      { id: 's2', date: '2027-01-10', week: 10, phase: 'build', discipline: 'run', title: 'Long run', minutes: 100, intensity: 'moderate', key: true, sourceIds: [], status: 'planned' },
    ],
  };
}

const READINESS: ReadinessResult = { score: 58, decision: 'steady', reasons: ['sleep_short', 'rhr_elevated', 'period_symptoms'] };

/** Independent leak detector: raw persona values that must never appear in what leaves. */
function leaks(persona: Persona, profile: AthleteProfile, payload: string): string[] {
  const [y, m, d] = profile.raceDate.split('-');
  const first = persona.name.split(' ')[0]!;
  const probes: [string, RegExp][] = [
    ['first name', new RegExp(`\\b${first}\\b`, 'i')],
    ['full name', new RegExp(persona.name, 'i')],
    ['email', new RegExp(persona.email.replace(/[.+]/g, '\\$&'), 'i')],
    ['phone', new RegExp(persona.phone.replace(/\D/g, '').slice(-7))],
    ['street', new RegExp(persona.street.replace(/\./g, '\\.'), 'i')],
    ['postcode', new RegExp(`\\b${persona.postcodeCity.split(' ')[0]}\\b`)],
    ['birth year', new RegExp(`\\b${profile.birthYear}\\b`)],
    ['race date iso', new RegExp(profile.raceDate)],
    ['race date de', new RegExp(`\\b${Number(d)}\\.\\s?0?${Number(m)}\\.`)],
    ['race year', new RegExp(`\\b${y}\\b`)],
    ['motive', new RegExp((profile.motive ?? '§§').replace(/[’']/g, '.'), 'i')],
  ];
  if (profile.weightKg) probes.push(['weight', new RegExp(`\\b${profile.weightKg}\\s?kg`, 'i')]);
  if (persona.iban) probes.push(['iban', /DE89/]);
  for (const dislike of profile.dislikes) probes.push([`dislike ${dislike}`, new RegExp(`\\b${dislike}\\b`, 'i')]);
  return probes.filter(([, re]) => re.test(payload)).map(([label]) => label);
}

afterEach(() => clearPersonalValues());

describe('toSanitizedFacts (structural layer)', () => {
  it('maps age to bands and race date to weeks', () => {
    expect(ageBand(1992, TODAY)).toBe('adult 30–39');
    expect(ageBand(2010, TODAY)).toBe('youth');
    expect(ageBand(1960, TODAY)).toBe('masters 50+');
    expect(raceInWeeks('2027-04-26', TODAY)).toBe('race in 24 weeks');
    expect(raceInWeeks('2026-11-10', TODAY)).toBe('race this week');
  });

  it('drops weight, names, motive, dislikes, birth year and race date; keeps categories', () => {
    const profile = makeProfile(PERSONAS[0]!.profile);
    const facts = toSanitizedFacts(profile, makePlan(profile), READINESS, { today: TODAY, skill: 'today_decision' });
    const text = renderFacts(facts);
    expect(Object.keys(facts).every((k) => (FACT_KEYS as readonly string[]).includes(k))).toBe(true);
    expect(text).not.toMatch(/62|1992|2027|olives|dad/);
    expect(facts.age_band).toBe('adult 30–39');
    expect(facts.race_in).toBe('race in 24 weeks');
    expect(facts.readiness_reasons).toEqual(['short sleep week', 'resting HR above usual', 'symptoms today']);
    expect(facts.today_session).toBe('run, easy, 45 min');
    expect(facts.plan_week).toBe('week 1 of 10');
    expect(facts.allergens).toBeUndefined();
  });

  it('keeps allergens as categories only for session_fuel and coach_chat', () => {
    const profile = makeProfile({ ...PERSONAS[7]!.profile });
    expect(toSanitizedFacts(profile, null, null, { today: TODAY, skill: 'session_fuel' }).allergens).toEqual(['nuts']);
    expect(toSanitizedFacts(profile, null, null, { today: TODAY, skill: 'coach_chat' }).allergens).toEqual(['nuts']);
    expect(toSanitizedFacts(profile, null, null, { today: TODAY, skill: 'life_happened' }).allergens).toBeUndefined();
  });

  it('turns raw health values into categories', () => {
    const profile = makeProfile(PERSONAS[2]!.profile);
    const facts = toSanitizedFacts(profile, null, null, {
      today: TODAY,
      health: { sleepHours: 5.8, restingHr3dMean: 61, restingHrBaseline: 54, hrv7dMean: 41, hrvBaseline: 50, hrvDays: 14 },
    });
    expect(facts).toMatchObject({ sleep: 'short sleep week', resting_hr: 'resting HR above usual', hrv: 'HRV below usual' });
    expect(renderFacts(facts)).not.toMatch(/\b(5\.8|61|54|41|50)\b/);
  });
});

describe('sanitizeForCloud (release gate: 0 personal fields out)', () => {
  it.each(PERSONAS.map((p) => [p.name, p] as const))('%s: 0 personal fields after sanitising', (_n, persona) => {
    const profile = makeProfile(persona.profile);
    registerPersonalValues(personalValuesOf(profile));
    const facts = toSanitizedFacts(profile, makePlan(profile), READINESS, { today: TODAY, skill: 'coach_chat' });
    // A careless caller that also leaks raw fields into the facts block: the sanitizer must drop them.
    const leakyFacts = renderFacts(facts).replace(
      '</facts>',
      `name: ${persona.name}\nbirth_year: ${profile.birthYear}\nrace_date: ${profile.raceDate}\nweight_kg: ${profile.weightKg ?? ''}\n</facts>`,
    );
    const request: CompletionRequest = {
      skill: 'coach_chat',
      system: `You are Ziel, a running coach. Use only these facts.\n${leakyFacts}`,
      messages: [
        { role: 'user', content: persona.chat },
        { role: 'assistant', content: 'Got it.' },
        { role: 'user', content: `Contact ${persona.email}, ${persona.phone}, ${persona.street}, ${persona.postcodeCity}.` },
      ],
    };

    const report = sanitizeWithReport(request);
    const payload = JSON.stringify(report.request);

    expect(report.blocked).toBe(false);
    expect(report.personalFieldsOut).toBe(0);
    expect(report.redactions).toBeGreaterThan(0);
    expect(leaks(persona, profile, payload)).toEqual([]);
    expect(countPersonal(report.request.system)).toBe(0);
    report.request.messages.forEach((m) => expect(countPersonal(m.content)).toBe(0));
    expect(report.fieldsOut).toContain('age_band');
    expect(report.fieldsOut).toContain('chat_text');
    expect(report.fieldsOut).not.toEqual(expect.arrayContaining(['name', 'birth_year', 'race_date', 'weight_kg']));
  });

  it('blocks the request when a registered personal value would leave', () => {
    const profile = makeProfile(PERSONAS[0]!.profile);
    registerPersonalValues(personalValuesOf(profile));
    const res = sanitizeForCloud({
      skill: 'coach_chat',
      system: 'coach',
      messages: [{ role: 'user', content: 'I want to Finish before my dad turns seventy, any tips?' }],
    });
    expect(res.blocked).toBe(true);
    expect(res.personalFieldsOut).toBe(1);
  });

  it('blocks on a registered dislike, but not on a substring of another word', () => {
    registerPersonalValues(['olives', 'ab']);
    const hit = sanitizeForCloud({ skill: 'session_fuel', system: 'fuel', messages: [{ role: 'user', content: 'No Olives please' }] });
    expect(hit.blocked).toBe(true);
    const miss = sanitizeForCloud({ skill: 'session_fuel', system: 'fuel', messages: [{ role: 'user', content: 'olivesque about tables' }] });
    expect(miss.blocked).toBe(false);
  });

  it('redacts an email and dates in free-text chat without blocking', () => {
    const res = sanitizeForCloud({
      skill: 'coach_chat',
      system: 'coach',
      messages: [{ role: 'user', content: 'Send it to a.b@example.org. My race is April 26 and the test is on 26.04.2027.' }],
    });
    expect(res.blocked).toBe(false);
    expect(res.personalFieldsOut).toBe(0);
    expect(res.request.messages[0]!.content).toBe('Send it to [email]. My race is [date] and the test is on [date].');
    expect(res.fieldsOut).toEqual(['chat_text']);
  });

  it('does not redact ordinary training talk', () => {
    const text = 'Run 10 km easy, then 4x 5 min at threshold. May I swap Tuesday? Week 6 of 24, 60 g carbs per hour, 3 marathons done.';
    expect(redactPersonal(text).text).toBe(text);
  });

  it('keeps the request shape and other fields', () => {
    const schema = { type: 'object' };
    const res = sanitizeForCloud({ skill: 'today_decision', system: 'x', messages: [], schema, maxTokens: 50 });
    expect(res.request.schema).toBe(schema);
    expect(res.request.maxTokens).toBe(50);
    expect(res.fieldsOut).toEqual([]);
  });
});
