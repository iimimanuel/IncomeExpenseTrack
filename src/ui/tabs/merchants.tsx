import React from 'react';
import type { TabProps } from './tab-config';
import { Catalog } from './catalog';

export function Merchants({ forms }: Pick<TabProps, 'forms'>) {
  return <Catalog kind="Merchants" forms={forms} />;
}
