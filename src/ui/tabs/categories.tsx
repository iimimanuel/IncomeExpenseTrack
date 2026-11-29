import React from 'react';
import type { TabProps } from './tab-config';
import { Catalog } from './catalog';

export function Categories({ forms }: Pick<TabProps, 'forms'>) {
  return <Catalog kind="Categories" forms={forms} />;
}
