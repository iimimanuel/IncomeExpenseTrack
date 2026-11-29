import React from 'react';
import { confirm, safely, useApp } from '../../../context';
import { Card, CurrencyPicker, OptionPicker, Txt } from '../../../components';
import { choices } from '../../../editor';
import { colorThemes, type ColorTheme } from '../../../../data/settings';
import { palettes } from '../../../theme';

const paletteOptions = colorThemes.map((value) => ({
  value,
  label: palettes[value].label,
  color: palettes[value].hero.surface,
}));

export function General() {
  const {
    data: { settings: s },
    configure,
  } = useApp();
  return (
    <Card title="General">
      <CurrencyPicker
        value={s.currency}
        onChange={(currency) =>
          confirm(
            'Change currency?',
            `Amounts will be relabeled ${currency}. No exchange-rate conversion occurs.`,
            () => configure({ currency }),
          )
        }
      />
      <Txt muted>One currency for all accounts. Amounts are not converted.</Txt>
      <OptionPicker
        label="Appearance"
        value={s.theme}
        options={choices(['system', 'light', 'dark', 'black'])}
        onChange={(theme) => void safely(() => configure({ theme: theme as typeof s.theme }))}
      />
      <OptionPicker
        label="Color palette"
        value={s.colorTheme}
        options={paletteOptions}
        onChange={(colorTheme) =>
          void safely(() => configure({ colorTheme: colorTheme as ColorTheme }))
        }
      />
    </Card>
  );
}
