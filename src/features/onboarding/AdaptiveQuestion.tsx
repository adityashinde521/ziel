import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button, Eyebrow, Footnote } from '@/components/ui';
import { color, space, type } from '@/theme/tokens';

import type { AnswerValue, BankQuestion } from './adaptive';
import { AnswerRow, Field, Group, Note, OptionChip, PrivacyLine, StepHeader, StepLayout, Stepper, TextButton, Wrap } from './controls';
import { ONBOARDING_EN as S } from './strings';

/**
 * One bank question per screen, drawn as the OnQuestion card: eyebrow, question, answer rows, "why we ask".
 * `key` the component by question key so local state resets.
 */
export function AdaptiveQuestion({ q, onAnswer, onSkip }: { q: BankQuestion; onAnswer: (v: AnswerValue) => void; onSkip: () => void }) {
  const min = q.min_value ?? 0;
  const max = q.max_value ?? 100;
  const initial = typeof q.default_value === 'number' ? q.default_value : min;
  const [num, setNum] = useState(initial);
  const [choice, setChoice] = useState<string | boolean | undefined>(undefined);
  const [multi, setMulti] = useState<string[]>([]);
  const [text, setText] = useState('');

  let ready = true;
  let submit: () => void = () => onAnswer(num);
  if (q.kind === 'single' || q.kind === 'yesno') {
    ready = choice !== undefined;
    submit = () => {
      if (choice !== undefined) onAnswer(choice);
    };
  } else if (q.kind === 'multi') {
    ready = multi.length > 0;
    submit = () => onAnswer(multi);
  } else if (q.kind === 'text') {
    ready = text.trim().length > 0;
    submit = () => onAnswer(text.trim());
  }

  const choices: { value: string | boolean; label: string }[] =
    q.kind === 'yesno'
      ? [
          { value: true, label: S.yes },
          { value: false, label: S.no },
        ]
      : (q.options ?? []).map((o) => ({ value: o.value, label: o.en }));

  return (
    <StepLayout
      footer={
        <>
          <TextButton label={S.skipForNow} onPress={onSkip} />
          <PrivacyLine />
          <Button label={S.next} onPress={submit} disabled={!ready} />
        </>
      }
    >
      <StepHeader title={S.adaptiveCaption} />
      <Group>
        <Eyebrow style={{ fontSize: type.caption.fontSize }}>{S.adaptiveEyebrow}</Eyebrow>
        <Text accessibilityRole="header" style={[type.headline, { color: color.text }]}>
          {q.text_en}
        </Text>

        {(q.kind === 'single' || q.kind === 'yesno') && (
          <View style={{ gap: space.sm }}>
            {choices.map((c) => (
              <AnswerRow key={String(c.value)} label={c.label} selected={choice === c.value} onPress={() => setChoice(c.value)} />
            ))}
          </View>
        )}

        {q.kind === 'multi' && (
          <Wrap>
            {(q.options ?? []).map((o) => (
              <OptionChip
                key={o.value}
                label={o.en}
                selected={multi.includes(o.value)}
                onPress={() => setMulti((m) => (m.includes(o.value) ? m.filter((x) => x !== o.value) : [...m, o.value]))}
              />
            ))}
          </Wrap>
        )}

        {(q.kind === 'number' || q.kind === 'slider') && (
          <Stepper value={num} onChange={setNum} min={min} max={max} step={q.step_value ?? 1} unit={q.unit ?? undefined} label={q.text_en} />
        )}

        {q.kind === 'text' && <Field value={text} onChangeText={setText} multiline label={q.text_en} />}

        {q.help_en ? <Footnote>{q.help_en}</Footnote> : null}
      </Group>
      <Note>{S.adaptiveNote}</Note>
    </StepLayout>
  );
}
