import React, { useState } from 'react';
import { Button, Card, Page, PageHeader } from '../../components';
import { safely, useApp } from '../../context';
import type { TabProps } from '../tab-config';
import { About } from './sections/about';
import { Backup } from './sections/backup';
import { CsvFiles } from './sections/csv';
import { DashboardCards } from './sections/dashboard-cards';
import { General } from './sections/general';
import { MonthCalendar } from './sections/month-calendar';
import { Reminders } from './sections/reminders';
import { Security } from './sections/security';
import { PcConnection } from './sections/pc-connection';
import type { SettingsWork } from './types';

export function Settings({ edit }: Pick<TabProps, 'edit'>) {
  const { demo, startDemo } = useApp();
  const [busy, setBusy] = useState(false);
  const work: SettingsWork['work'] = (action) => {
    setBusy(true);
    void safely(action).finally(() => setBusy(false));
  };

  return (
    <Page narrow>
      <PageHeader title="Settings" />
      <General />
      {startDemo && (
        <Card>
          <Button title="Start demo mode" icon="play" secondary onPress={startDemo} />
        </Card>
      )}
      {!demo && <Security edit={edit} />}
      {!demo && <PcConnection />}
      {!demo && <Reminders work={work} />}
      <DashboardCards />
      <MonthCalendar />
      <Backup busy={busy} work={work} />
      <CsvFiles busy={busy} work={work} />
      {!demo && <About edit={edit} />}
    </Page>
  );
}
