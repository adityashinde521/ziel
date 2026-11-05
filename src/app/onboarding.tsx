import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Button, Eyebrow, Footnote, IconTile, Row, Screen } from '@/components/ui';
import { useStore } from '@/data/persistedStore';
import { planStore, profileStore } from '@/data/profileStore';
import { buildPlan, feasibilityNote, weeksToGo } from '@/domain/plan/engine';
import { ageAt, daysBetween, level, localISODate } from '@/domain/plan/rules';
import type { Allergen, CurrentTraining, Diet, EventId, HealthScreen, Need, TimeOfDay } from '@/domain/types';
import { AdaptiveQuestion } from '@/features/onboarding/AdaptiveQuestion';
import { ageBand, contextFrom, nextQuestion, type AnswerValue } from '@/features/onboarding/adaptive';
import { longDate, MonthCalendar } from '@/features/onboarding/Calendar';
import {
  ChoiceRow,
  DayToggles,
  Field,
  Group,
  Hairline,
  InfoRow,
  KeyValue,
  Note,
  NumberRow,
  OptionChip,
  Panel,
  PanelText,
  PrivacyLine,
  RangeField,
  Segmented,
  StepHeader,
  StepLayout,
  Stepper,
  TextButton,
  TopBar,
  Wrap,
  YearWheel,
} from '@/features/onboarding/controls';
import { defaultDraft, lenaDraft, summaryFacts, toProfile, type Draft } from '@/features/onboarding/draft';
import { ONBOARDING_EN as S } from '@/features/onboarding/strings';
import { factRow } from '@/features/onboarding/summaryRows';
import { color, space, type } from '@/theme/tokens';

const STEPS = ['welcome', 'device', 'age', 'event', 'date', 'fitness', 'days', 'health', 'needs', 'adaptive', 'food', 'motive', 'summary'] as const;
type Step = (typeof STEPS)[number];

const EVENTS = Object.keys(S.events) as EventId[];
const TRAINING = Object.keys(S.training) as CurrentTraining[];
const TIMES = Object.keys(S.times) as TimeOfDay[];
const TIME_OPTIONS = TIMES.map((t) => ({ value: t, label: S.times[t] }));
const NEEDS = Object.keys(S.needs) as Need[];
const ALLERGENS = Object.keys(S.allergens) as Allergen[];
const DIETS = Object.keys(S.diets) as Diet[];
const HEALTH_KEYS = Object.keys(S.healthQ) as (keyof HealthScreen)[];
const EVENT_ICON: Record<EventId, 'run' | 'hyrox' | 'swim' | 'ride'> = {
  marathon: 'run',
  half_marathon: 'run',
  '10k': 'run',
  '5k': 'run',
  hyrox: 'hyrox',
  sprint_triathlon: 'swim',
  olympic_triathlon: 'swim',
  cycling: 'ride',
};

/** Onboarding (handoff §6.2; artboards docs/design/midnight-volt/On*.dc.html): fixed order, one question per screen in the adaptive block. */
export default function OnboardingScreen() {
  const today = localISODate();
  const existing = useStore(profileStore);
  const [draft, setDraft] = useState<Draft>(() => (existing ? { ...existing } : defaultDraft(today)));
  const [stepIdx, setStepIdx] = useState(0);
  const [asked, setAsked] = useState<string[]>([]);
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
  const continueFooter = (disabled?: boolean) => (
    <>
      <PrivacyLine />
      <Button label={S.next} onPress={next} disabled={disabled} />
    </>
  );
  const skipFooter = (
    <>
      <TextButton label={S.skipForNow} onPress={next} />
      <Button label={S.next} onPress={next} />
    </>
  );

  return (
    <Screen tabBar={false} scroll={false} style={{ gap: 0 }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {step !== 'welcome' && <TopBar onBack={back} step={stepIdx} total={STEPS.length - 1} />}

        {step === 'welcome' && (
          <StepLayout
            footer={
              <>
                <Footnote style={{ textAlign: 'center' }}>{S.welcomeFoot}</Footnote>
                <Button label={S.start} onPress={next} />
                <Button
                  label={S.demoLena}
                  kind="ghost"
                  onPress={() => {
                    setDraft(lenaDraft(today));
                    setAsked(['profile.sex', 'athlete.ambition']);
                    go('summary');
                  }}
                />
              </>
            }
          >
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3, paddingHorizontal: space.xs, marginTop: space.xxl }}>
              <Text style={[type.hero, { color: color.text, fontWeight: '800' }]}>ziel</Text>
              <View style={{ width: space.sm, height: space.sm, borderRadius: 2, backgroundColor: color.accent }} />
            </View>
            <View style={{ gap: space.sm, paddingHorizontal: space.xs }}>
              <Eyebrow>{S.welcomeTitle}</Eyebrow>
              <Text accessibilityRole="header" style={[type.hero, { color: color.text }]}>
                {S.welcomeLead}
              </Text>
            </View>
            <Group padded={false}>
              {S.promises.map((p, i) => (
                <NumberRow key={p.title} n={i + 1} title={p.title} detail={p.body} last={i === S.promises.length - 1} />
              ))}
            </Group>
            <Panel icon="lock">
              <PanelText>{S.privacy}</PanelText>
            </Panel>
          </StepLayout>
        )}

        {step === 'device' && (
          <StepLayout
            footer={
              <>
                <TextButton label={S.later} onPress={next} />
                <Button
                  label={S.chooseModel}
                  onPress={() => {
                    next();
                    router.push('/model');
                  }}
                />
              </>
            }
          >
            <StepHeader title={S.deviceTitle} help={S.deviceHelp} />
          </StepLayout>
        )}

        {step === 'age' && (
          <StepLayout
            footer={
              age < 16 ? (
                <Button label={S.under16Exit} kind="secondary" onPress={() => BackHandler.exitApp()} />
              ) : (
                continueFooter()
              )
            }
          >
            <StepHeader title={S.ageTitle} help={S.ageHelp} />
            <Group>
              <Eyebrow style={{ fontSize: type.caption.fontSize }}>{S.yearLabel}</Eyebrow>
              <YearWheel value={draft.birthYear} onChange={(v) => update({ birthYear: v })} min={1930} max={Number(today.slice(0, 4))} label={S.yearLabel} />
              <KeyValue label={S.ageBandLabel} value={age < 16 ? `${age}` : ageBand(age)} />
            </Group>
            {age < 16 ? (
              <Panel title={S.under16Title} tone="warn">
                <PanelText>{S.under16Body}</PanelText>
              </Panel>
            ) : (
              <Note>{age < 18 ? S.youthNote : S.ageNote}</Note>
            )}
          </StepLayout>
        )}

        {step === 'event' && (
          <StepLayout footer={<PrivacyLine />}>
            <StepHeader title={S.eventTitle} help={S.eventHelp} />
            <Group padded={false}>
              {EVENTS.map((e, i) => (
                <Row
                  key={e}
                  icon={EVENT_ICON[e]}
                  tint={draft.event === e ? color.accent : undefined}
                  title={S.events[e]}
                  detail={S.eventDetail[e]}
                  last={i === EVENTS.length - 1}
                  trailing={draft.event === e ? <Icon name="check" size={18} tint={color.accent} /> : undefined}
                  onPress={() => {
                    update({ event: e });
                    next();
                  }}
                />
              ))}
            </Group>
            <Note>{S.eventNote}</Note>
          </StepLayout>
        )}

        {step === 'date' && (
          <StepLayout footer={continueFooter(available <= 0)}>
            <StepHeader title={S.dateTitle} help={S.dateHelp} />
            <Group>
              <MonthCalendar value={draft.raceDate} min={today} onChange={(d) => update({ raceDate: d })} />
            </Group>
            {available > 0 ? (
              <Panel tone="accent" icon="flag" title={S.weeksToGo(weeksToGo(today, draft.raceDate))}>
                <PanelText>{longDate(draft.raceDate)}</PanelText>
                {note ? <PanelText>{note}</PanelText> : null}
              </Panel>
            ) : (
              <Note>{S.dateInvalid}</Note>
            )}
          </StepLayout>
        )}

        {step === 'fitness' && (
          <StepLayout footer={continueFooter()}>
            <StepHeader title={S.fitnessTitle} help={S.fitnessHelp} />
            <Group padded={false}>
              {TRAINING.map((t, i) => (
                <ChoiceRow
                  key={t}
                  label={S.training[t]}
                  detail={S.trainingDetail[t] || undefined}
                  selected={draft.currentTraining === t}
                  onPress={() => update({ currentTraining: t })}
                  last={i === TRAINING.length - 1}
                />
              ))}
            </Group>
            <Group>
              <RangeField
                label={draft.event === 'cycling' ? S.longestRide : S.longestRun}
                value={draft.longestKm}
                onChange={(v) => update({ longestKm: v })}
                min={0}
                max={draft.event === 'cycling' ? 300 : 60}
                step={draft.event === 'cycling' ? 5 : 1}
                unit={S.km}
              />
            </Group>
          </StepLayout>
        )}

        {step === 'days' && (
          <StepLayout footer={continueFooter(draft.trainingDays.length < 2)}>
            <StepHeader title={S.daysTitle} help={S.daysHelp} />
            <Group>
              <Eyebrow style={{ fontSize: type.caption.fontSize }}>{S.daysLabel}</Eyebrow>
              <DayToggles
                selected={draft.trainingDays}
                onToggle={(i) =>
                  update({ trainingDays: draft.trainingDays.includes(i) ? draft.trainingDays.filter((d) => d !== i) : [...draft.trainingDays, i].sort((a, b) => a - b) })
                }
              />
              <KeyValue label={S.sessionsLabel} value={S.sessionsValue(draft.trainingDays.length)} />
            </Group>
            <Group>
              <Eyebrow style={{ fontSize: type.caption.fontSize }}>{S.timeOfDay}</Eyebrow>
              <Segmented options={TIME_OPTIONS} value={draft.timeOfDay} onChange={(t) => update({ timeOfDay: t })} />
            </Group>
          </StepLayout>
        )}

        {step === 'health' && (
          <StepLayout footer={continueFooter()}>
            <StepHeader title={S.healthTitle} help={S.healthHelp} />
            <Group>
              {HEALTH_KEYS.map((k, i) => (
                <View key={k} style={{ gap: space.lg }}>
                  {i > 0 ? <Hairline /> : null}
                  <View style={{ gap: 10 }}>
                    <Text style={[type.body, { color: color.text }]}>{S.healthQ[k]}</Text>
                    <Wrap>
                      <OptionChip label={S.no} selected={!draft.health[k]} onPress={() => update({ health: { ...draft.health, [k]: false } })} />
                      <OptionChip label={S.yes} selected={draft.health[k]} onPress={() => update({ health: { ...draft.health, [k]: true } })} />
                    </Wrap>
                  </View>
                </View>
              ))}
            </Group>
            {healthFlag && (
              <Panel title={S.doctorTitle} tone="warn">
                <PanelText>{S.doctorBody}</PanelText>
              </Panel>
            )}
          </StepLayout>
        )}

        {step === 'needs' && (
          <StepLayout footer={skipFooter}>
            <StepHeader title={S.needsTitle} help={S.needsHelp} />
            <Group padded={false}>
              {NEEDS.map((n) => (
                <ChoiceRow
                  key={n}
                  mode="check"
                  label={S.needs[n]}
                  selected={draft.needs.includes(n)}
                  onPress={() => update({ needs: draft.needs.includes(n) ? draft.needs.filter((x) => x !== n) : [...draft.needs, n] })}
                />
              ))}
              <ChoiceRow mode="check" label={S.none} selected={draft.needs.length === 0} onPress={() => update({ needs: [] })} last />
            </Group>
            {draft.needs.includes('pregnant_postpartum') && (
              <Group>
                <Eyebrow style={{ fontSize: type.caption.fontSize }}>{S.postpartumMonths}</Eyebrow>
                <Stepper value={draft.postpartumMonths ?? 0} onChange={(v) => update({ postpartumMonths: v })} min={0} max={12} label={S.postpartumMonths} />
              </Group>
            )}
          </StepLayout>
        )}

        {step === 'adaptive' &&
          (question ? (
            <AdaptiveQuestion key={question.key} q={question} onAnswer={(v) => answerAdaptive(question.key, v)} onSkip={() => answerAdaptive(question.key)} />
          ) : (
            <StepLayout footer={continueFooter()}>
              <StepHeader title={S.adaptiveCaption} help={S.coverageNone} />
            </StepLayout>
          ))}

        {step === 'food' && (
          <StepLayout footer={skipFooter}>
            <StepHeader title={S.foodTitle} help={S.foodHelp} />
            <Group>
              <Eyebrow style={{ fontSize: type.caption.fontSize }}>{S.allergensLabel}</Eyebrow>
              <Wrap>
                {ALLERGENS.map((a) => (
                  <OptionChip
                    key={a}
                    hard
                    label={S.allergens[a]}
                    selected={draft.allergens.includes(a)}
                    onPress={() => update({ allergens: draft.allergens.includes(a) ? draft.allergens.filter((x) => x !== a) : [...draft.allergens, a] })}
                  />
                ))}
              </Wrap>
              <Footnote>{S.allergensNote}</Footnote>
            </Group>
            <Group>
              <Eyebrow style={{ fontSize: type.caption.fontSize }}>{S.dietLabel}</Eyebrow>
              <Wrap>
                {DIETS.map((d) => (
                  <OptionChip key={d} label={S.diets[d]} selected={draft.diet === d} onPress={() => update({ diet: d })} />
                ))}
              </Wrap>
            </Group>
            {age >= 18 && (
              <Group>
                <Eyebrow style={{ fontSize: type.caption.fontSize }}>{S.weightLabel}</Eyebrow>
                <Stepper value={draft.weightKg ?? 65} onChange={(v) => update({ weightKg: v })} min={35} max={160} unit="kg" label={S.weightLabel} />
              </Group>
            )}
          </StepLayout>
        )}

        {step === 'motive' && (
          <StepLayout
            footer={
              <>
                <TextButton label={S.skipForNow} onPress={next} />
                {continueFooter()}
              </>
            }
          >
            <StepHeader title={S.motiveTitle} help={S.motiveHelp} />
            <Group>
              <Eyebrow style={{ fontSize: type.caption.fontSize }}>{S.motiveOwn}</Eyebrow>
              <Field value={draft.motive ?? ''} onChangeText={(t) => update({ motive: t })} placeholder={S.motivePlaceholder} label={S.motiveOwn} multiline />
            </Group>
            <Group>
              <Eyebrow style={{ fontSize: type.caption.fontSize }}>{S.motivePick}</Eyebrow>
              <Wrap>
                {S.motiveChips.map((m) => (
                  <OptionChip key={m} label={m} selected={draft.motive === m} onPress={() => update({ motive: m })} />
                ))}
              </Wrap>
            </Group>
          </StepLayout>
        )}

        {step === 'summary' && (
          <StepLayout
            footer={
              <>
                <Footnote style={{ textAlign: 'center' }}>{S.summaryHelp}</Footnote>
                <Button label={S.build} onPress={finish} disabled={available < 0 || age < 16} />
              </>
            }
          >
            <StepHeader title={S.summaryTitle(facts.length)} />
            <Group>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[type.title, { color: color.text }]}>{S.events[draft.event]}</Text>
                  <Text style={[type.subhead, type.number, { color: color.secondary }]}>
                    {longDate(draft.raceDate)}
                    {available > 0 ? ` · ${S.weeksToGo(weeksToGo(today, draft.raceDate))}` : ''}
                  </Text>
                </View>
                <IconTile name="flag" tint={color.accent} bg={color.accentTint} />
              </View>
              <Hairline />
              <KeyValue label={S.summarySessions} value={`${S.sessionsValue(draft.trainingDays.length)} · ${S.times[draft.timeOfDay].toLowerCase()}`} />
              <KeyValue label={S.summaryDays} value={draft.trainingDays.map((i) => S.dayLong[i]).join(', ')} />
            </Group>
            <Group padded={false}>
              {facts.map((f, i) => {
                const r = factRow(f);
                return <InfoRow key={f} icon={r.icon} signal={r.signal} title={r.title} detail={r.category} last={i === facts.length - 1} />;
              })}
            </Group>
            <Group>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <IconTile name="sparkles" tint={color.accent} bg={color.accentTint} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[type.headline, type.number, { color: color.text }]}>
                    {asked.length > 0 ? S.coverage(asked.filter((k) => k in draft.adaptive).length, asked.length) : S.coverageNone}
                  </Text>
                  <Footnote>{S.coverageHelp}</Footnote>
                </View>
              </View>
            </Group>
            {note ? (
              <Panel title={S.feasibility} tone="warn">
                <PanelText>{note}</PanelText>
              </Panel>
            ) : null}
          </StepLayout>
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}
