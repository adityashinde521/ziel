import { useState } from 'react';
import { View } from 'react-native';

import { Body, Button, Caption, Chip, H2 } from '@/components/ui';
import { space } from '@/theme/tokens';

import type { AnswerValue, BankQuestion } from './adaptive';
import { Field, OptionRow, Stepper, Wrap } from './controls';
import { ONBOARDING_EN as S } from './strings';

/** One bank question per screen. `key` the component by question key so local state resets. */
export function AdaptiveQuestion({ q, onAnswer, onSkip }: { q: BankQuestion; onAnswer: (v: AnswerValue) => void; onSkip: () => void }) {
  const min = q.min_value ?? 0;
  const max = q.max_value ?? 100;
  const initial = typeof q.default_value === 'number' ? q.default_value : min;
  const [num, setNum] = useState(initial);
  const [multi, setMulti] = useState<string[]>([]);
  const [text, setText] = useState('');

  return (
    <View style={{ gap: space.lg }}>
      <Caption>{S.adaptiveCaption}</Caption>
      <H2>{q.text_en}</H2>
      {q.help_en ? <Body muted>{q.help_en}</Body> : null}

      {q.kind === 'single' && (
        <View style={{ gap: space.sm }}>
          {(q.options ?? []).map((o) => (
            <OptionRow key={o.value} label={o.en} onPress={() => onAnswer(o.value)} />
          ))}
        </View>
      )}

      {q.kind === 'yesno' && (
        <View style={{ gap: space.sm }}>
          <OptionRow label={S.yes} onPress={() => onAnswer(true)} />
          <OptionRow label={S.no} onPress={() => onAnswer(false)} />
        </View>
      )}

      {q.kind === 'multi' && (
        <>
          <Wrap>
            {(q.options ?? []).map((o) => (
              <Chip
                key={o.value}
                label={o.en}
                selected={multi.includes(o.value)}
                onPress={() => setMulti((m) => (m.includes(o.value) ? m.filter((x) => x !== o.value) : [...m, o.value]))}
              />
            ))}
          </Wrap>
          <Button label={S.next} onPress={() => onAnswer(multi)} disabled={multi.length === 0} />
        </>
      )}

      {(q.kind === 'number' || q.kind === 'slider') && (
        <>
          <Stepper value={num} onChange={setNum} min={min} max={max} step={q.step_value ?? 1} unit={q.unit ?? undefined} label={q.text_en} />
          <Button label={S.next} onPress={() => onAnswer(num)} />
        </>
      )}

      {q.kind === 'text' && (
        <>
          <Field value={text} onChangeText={setText} multiline />
          <Button label={S.next} onPress={() => onAnswer(text.trim())} disabled={text.trim().length === 0} />
        </>
      )}

      <Button label={S.skip} kind="secondary" onPress={onSkip} />
    </View>
  );
}
