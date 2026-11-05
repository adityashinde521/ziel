import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { BackHandler, Pressable, Text, View } from 'react-native';

import { Body, Button, Caption, Card, Chip, H1, H2, Screen } from '@/components/ui';
import { useStore } from '@/data/persistedStore';
import { planStore, profileStore } from '@/data/profileStore';
import { buildPlan, feasibilityNote, weeksToGo } from '@/domain/plan/engine';
import { addDays, ageAt, daysBetween, level, localISODate } from '@/domain/plan/rules';
import type { Allergen, CurrentTraining, Diet, EventId, HealthScreen, Need, TimeOfDay } from '@/domain/types';
import { AdaptiveQuestion } from '@/features/onboarding/AdaptiveQuestion';
import { contextFrom, nextQuestion, type AnswerValue } from '@/features/onboarding/adaptive';
import { Field, OptionRow, Panel, Stepper, Wrap } from '@/features/onboarding/controls';
import { defaultDraft, lenaDraft, summaryFacts, toProfile, type Draft } from '@/features/onboarding/draft';
import { ONBOARDING_EN as S } from '@/features/onboarding/strings';
import { color, space, type } from '@/theme/tokens';

const STEPS = ['welcome', 'age', 'event', 'date', 'fitness', 'days', 'health', 'needs', 'adaptive', 'food', 'motive', 'summary'] as const;
type Step = (typeof STEPS)[number];

const EVENTS = Object.keys(S.events) as EventId[];
const TRAINING = Object.keys(S.training) as CurrentTraining[];
const TIMES = Object.keys(S.times) as TimeOfDay[];
const NEEDS = Object.keys(S.needs) as Need[];
const ALLERGENS = Object.keys(S.allergens) as Allergen[];
const DIETS = Object.keys(S.diets) as Diet[];
const HEALTH_KEYS = Object.keys(S.healthQ) as (keyof HealthScreen)[];

/** Onboarding (handoff §6.2): fixed order, one question per screen in the adaptive block. */
export default function OnboardingScreen() {
  const today = localISODate();
  const existing = useStore(profileStore);
  const [draft, setDraft] = useState<Draft>(() => (existing ? { ...existing } : defaultDraft(today)));
  const [stepIdx, setStepIdx] = useState(0);
  const [asked, setAsked] = useState<string[]>([]);
  const [dateText, setDateText] = useState(draft.raceDate);
  const step: Step = STEPS[stepIdx]!;

  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const go = (s: Step) => setStepIdx(STEPS.indexOf(s));
  const next = () => setStepIdx((i) => Math.min(STEPS.length - 1, i + 1));
  const back = () => {
    if (step === 'adaptive' && asked.length > 0) {
      const last = asked[asked.length - 1]!;
      setAsked((a) => a.slice(0, -1));
      setDraft((d) => {
        const adaptive = { ...d.adaptive };
        delete adaptive[last];
        return { ...d, adaptive };
      });
      return;
    }
    if (step === 'food' && asked.length > 0) return go('adaptive');
    setStepIdx((i) => Math.max(0, i - 1));
  };

  const age = ageAt(draft, today);
  const ctx = useMemo(() => contextFrom(draft, today, draft.adaptive), [draft, today]);
  const question = step === 'adaptive' ? nextQuestion(ctx, asked) : undefined;
  const answerAdaptive = (key: string, value?: AnswerValue) => {
    setAsked((a) => [...a, key]);
    if (value !== undefined) setDraft((d) => ({ ...d, adaptive: { ...d.adaptive, [key]: value } }));
  };

  const finish = () => {
    const profile = toProfile(draft);
    profileStore.set(profile);
    planStore.set({ current: buildPlan(profile, today), previous: null });
    router.replace('/');
  };

  const available = daysBetween(today, draft.raceDate);
  const note = available >= 0 ? feasibilityNote(draft, level(draft), available) : undefined;
  const healthFlag = HEALTH_KEYS.some((k) => draft.health[k]);
  const facts = step === 'summary' ? summaryFacts(draft, today) : [];

  return (
    <Screen>
      {step !== 'welcome' && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Pressable accessibilityRole="button" onPress={back} hitSlop={12}>
            <Text style={[type.headline, { color: color.accent }]}>{S.back}</Text>
          </Pressable>
          <Caption>{S.stepOf(stepIdx, STEPS.length - 1)}</Caption>
        </View>
      )}

      {step === 'welcome' && (
        <>
          <Caption>ziel</Caption>
          <H1>{S.welcomeTitle}</H1>
          <Body muted>{S.welcomeLead}</Body>
          {S.promises.map((p, i) => (
            <Card key={p.title}>
              <Text style={[type.headline, { color: color.accent }]}>{i + 1}</Text>
              <Text style={[type.headline, { color: color.text }]}>{p.title}</Text>
              <Body muted>{p.body}</Body>
            </Card>
          ))}
          <Panel title="Privacy">
            <Body muted>{S.privacy}</Body>
          </Panel>
          <Button label={S.start} onPress={next} />
          <Button
            label={S.demoLena}
            kind="secondary"
            onPress={() => {
              setDraft(lenaDraft(today));
              setAsked(['profile.sex', 'athlete.ambition']);
              go('summary');
            }}
          />
        </>
      )}

      {step === 'age' && (
        <>
          <H2>{S.ageTitle}</H2>
          <Body muted>{S.ageHelp}</Body>
          <Stepper value={draft.birthYear} onChange={(v) => update({ birthYear: v })} min={1930} max={Number(today.slice(0, 4))} label={S.ageTitle} />
          {age < 16 ? (
            <Panel title={S.under16Title} tone="warn">
              <Body muted>{S.under16Body}</Body>
              <Button label={S.under16Exit} kind="secondary" onPress={() => BackHandler.exitApp()} />
            </Panel>
          ) : (
            <>
              {age < 18 && <Body muted>{S.youthNote}</Body>}
              <Button label={S.next} onPress={next} />
            </>
          )}
        </>
      )}

      {step === 'event' && (
        <>
          <H2>{S.eventTitle}</H2>
          <View style={{ gap: space.sm }}>
            {EVENTS.map((e) => (
              <OptionRow
                key={e}
                label={S.events[e]}
                selected={draft.event === e}
                onPress={() => {
                  update({ event: e });
                  next();
                }}
              />
            ))}
          </View>
        </>
      )}

      {step === 'date' && (
        <>
          <H2>{S.dateTitle}</H2>
          <Body muted>{S.dateHelp}</Body>
          <Field
            value={dateText}
            keyboard="numbers-and-punctuation"
            onChangeText={(t) => {
              setDateText(t);
              if (/^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t))) update({ raceDate: t });
            }}
          />
          <Wrap>
            <Chip
              label={S.minusWeek}
              onPress={() => {
                const d = addDays(draft.raceDate, -7);
                update({ raceDate: d });
                setDateText(d);
              }}
            />
            <Chip
              label={S.plusWeek}
              onPress={() => {
                const d = addDays(draft.raceDate, 7);
                update({ raceDate: d });
                setDateText(d);
              }}
            />
          </Wrap>
          {available > 0 ? (
            <Card>
              <Text style={[type.title, type.number, { color: color.text }]}>{S.weeksToGo(weeksToGo(today, draft.raceDate))}</Text>
              {note ? <Body muted>{note}</Body> : null}
            </Card>
          ) : (
            <Body muted>{S.dateInvalid}</Body>
          )}
          <Button label={S.next} onPress={next} disabled={available <= 0} />
        </>
      )}

      {step === 'fitness' && (
        <>
          <H2>{S.fitnessTitle}</H2>
          <View style={{ gap: space.sm }}>
            {TRAINING.map((t) => (
              <OptionRow key={t} label={S.training[t]} selected={draft.currentTraining === t} onPress={() => update({ currentTraining: t })} />
            ))}
          </View>
          <Caption>{draft.event === 'cycling' ? S.longestRide : S.longestRun}</Caption>
          <Stepper value={draft.longestKm} onChange={(v) => update({ longestKm: v })} min={0} max={draft.event === 'cycling' ? 300 : 60} unit={S.km} label={S.longestRun} />
          <Button label={S.next} onPress={next} />
        </>
      )}

      {step === 'days' && (
        <>
          <H2>{S.daysTitle}</H2>
          <Body muted>{S.daysHelp}</Body>
          <Wrap>
            {S.dayLong.map((label, i) => (
              <Chip
                key={label}
                label={label}
                selected={draft.trainingDays.includes(i)}
                onPress={() =>
                  update({ trainingDays: draft.trainingDays.includes(i) ? draft.trainingDays.filter((d) => d !== i) : [...draft.trainingDays, i].sort((a, b) => a - b) })
                }
              />
            ))}
          </Wrap>
          <Caption>{S.timeOfDay}</Caption>
          <Wrap>
            {TIMES.map((t) => (
              <Chip key={t} label={S.times[t]} selected={draft.timeOfDay === t} onPress={() => update({ timeOfDay: t })} />
            ))}
          </Wrap>
          <Button label={S.next} onPress={next} disabled={draft.trainingDays.length < 2} />
        </>
      )}

      {step === 'health' && (
        <>
          <H2>{S.healthTitle}</H2>
          <Body muted>{S.healthHelp}</Body>
          {HEALTH_KEYS.map((k) => (
            <Card key={k}>
              <Body>{S.healthQ[k]}</Body>
              <Wrap>
                <Chip label={S.yes} selected={draft.health[k]} onPress={() => update({ health: { ...draft.health, [k]: true } })} />
                <Chip label={S.no} selected={!draft.health[k]} onPress={() => update({ health: { ...draft.health, [k]: false } })} />
              </Wrap>
            </Card>
          ))}
          {healthFlag && (
            <Panel title={S.doctorTitle} tone="warn">
              <Body muted>{S.doctorBody}</Body>
            </Panel>
          )}
          <Button label={S.next} onPress={next} />
        </>
      )}

      {step === 'needs' && (
        <>
          <H2>{S.needsTitle}</H2>
          <View style={{ gap: space.sm }}>
            {NEEDS.map((n) => (
              <OptionRow
                key={n}
                label={S.needs[n]}
                selected={draft.needs.includes(n)}
                onPress={() => update({ needs: draft.needs.includes(n) ? draft.needs.filter((x) => x !== n) : [...draft.needs, n] })}
              />
            ))}
            <OptionRow label={S.none} selected={draft.needs.length === 0} onPress={() => update({ needs: [] })} />
          </View>
          {draft.needs.includes('pregnant_postpartum') && (
            <>
              <Caption>{S.postpartumMonths}</Caption>
              <Stepper value={draft.postpartumMonths ?? 0} onChange={(v) => update({ postpartumMonths: v })} min={0} max={12} label={S.postpartumMonths} />
            </>
          )}
          <Button label={S.next} onPress={next} />
        </>
      )}

      {step === 'adaptive' &&
        (question ? (
          <AdaptiveQuestion key={question.key} q={question} onAnswer={(v) => answerAdaptive(question.key, v)} onSkip={() => answerAdaptive(question.key)} />
        ) : (
          <>
            <H2>{S.adaptiveCaption}</H2>
            <Button label={S.next} onPress={next} />
          </>
        ))}

      {step === 'food' && (
        <>
          <H2>{S.foodTitle}</H2>
          <Caption>{S.allergensLabel}</Caption>
          <Wrap>
            {ALLERGENS.map((a) => (
              <Chip
                key={a}
                label={S.allergens[a]}
                selected={draft.allergens.includes(a)}
                onPress={() => update({ allergens: draft.allergens.includes(a) ? draft.allergens.filter((x) => x !== a) : [...draft.allergens, a] })}
              />
            ))}
          </Wrap>
          <Caption>{S.dietLabel}</Caption>
          <Wrap>
            {DIETS.map((d) => (
              <Chip key={d} label={S.diets[d]} selected={draft.diet === d} onPress={() => update({ diet: d })} />
            ))}
          </Wrap>
          {age >= 18 && (
            <>
              <Caption>{S.weightLabel}</Caption>
              <Stepper value={draft.weightKg ?? 65} onChange={(v) => update({ weightKg: v })} min={35} max={160} unit="kg" label={S.weightLabel} />
            </>
          )}
          <Button label={S.next} onPress={next} />
        </>
      )}

      {step === 'motive' && (
        <>
          <H2>{S.motiveTitle}</H2>
          <Body muted>{S.motiveHelp}</Body>
          <Wrap>
            {S.motiveChips.map((m) => (
              <Chip key={m} label={m} selected={draft.motive === m} onPress={() => update({ motive: m })} />
            ))}
          </Wrap>
          <Field value={draft.motive ?? ''} onChangeText={(t) => update({ motive: t })} placeholder={S.motivePlaceholder} multiline />
          <Button label={S.next} onPress={next} />
        </>
      )}

      {step === 'summary' && (
        <>
          <H1>{S.summaryTitle(facts.length)}</H1>
          <Body muted>{S.summaryHelp}</Body>
          <Card>
            {facts.map((f) => (
              <Body key={f}>{f}</Body>
            ))}
          </Card>
          {note ? (
            <Panel title="Feasibility" tone="warn">
              <Body muted>{note}</Body>
            </Panel>
          ) : null}
          <Button label={S.build} onPress={finish} disabled={available < 0 || age < 16} />
        </>
      )}
    </Screen>
  );
}
