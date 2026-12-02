'use client';

import { UA_PHONE_EXAMPLE, formatUkrainianPhoneInput } from '@formula/shared';
import type { ComponentProps } from 'react';

import { Input } from '@/components/ui/input';

type PhoneInputProps = Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'type'> & {
  /** Завжди записується як `+380 98 938 55 85` у межах наявних цифр; `''` якщо порожньо. */
  value: string;
  onChange: (value: string) => void;
};

/**
 * Поле українського телефону. Що б не ввели чи не вставили (`0989385585`, `380989385585`,
 * `+380 (98) 938-55-85`), одразу стає `+380 98 938 55 85`, тож форма ніколи не тримає
 * іншого вигляду. `maxLength` навмисно немає: вставлений номер із дужками й дефісами
 * довший за форматований, а цифри форматер обрізає сам.
 */
export function PhoneInput({ value, onChange, ...props }: PhoneInputProps) {
  return (
    <Input
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      placeholder={UA_PHONE_EXAMPLE}
      value={value}
      onChange={(event) => onChange(formatUkrainianPhoneInput(event.target.value))}
      {...props}
    />
  );
}
