import React, { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Button, Card, Choice, Page, PageHeader } from '../../components';
import { useApp } from '../../context';
import {
  compactChartGroup,
  dashboardColumnsBreakpoint,
  dashboardSection,
  type DashboardSectionId,
} from '../../../data/dashboard-layout';
import { today } from '../../../domain/finance';
import type { TabProps } from '../tab-config';
import { sectionComponents } from './sections';
import type { DashboardSectionProps } from './types';

const [firstChart, secondChart] = compactChartGroup.sections;

function chartPairIndex(sections: DashboardSectionId[]) {
  return sections.findIndex(
    (id, index) => id === firstChart && sections[index + 1] === secondChart,
  );
}

function ChartGroup(props: DashboardSectionProps) {
  const [active, setActive] = useState<DashboardSectionId>(firstChart);
  const ActiveChart = sectionComponents[active];
  return (
    <Card title={compactChartGroup.title}>
      <Choice
        segmented
        value={active}
        options={compactChartGroup.sections.map((id) => ({ value: id, label: id }))}
        onChange={(value) => {
          const id = compactChartGroup.sections.find((section) => section === value);
          if (id) setActive(id);
        }}
      />
      <ActiveChart {...props} />
    </Card>
  );
}

function DashboardSections({
  sections,
  ...props
}: DashboardSectionProps & { sections: DashboardSectionId[] }) {
  const pair = props.wide ? -1 : chartPairIndex(sections);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 16 }}>
      {sections.map((id, index) => {
        if (pair >= 0 && index === pair + 1) return null;
        const definition = dashboardSection(id);
        const Section = sectionComponents[id];
        let content = <Section {...props} />;
        if (index === pair) content = <ChartGroup {...props} />;
        else if (!definition.standalone) content = <Card title={id}>{content}</Card>;
        return (
          <View
            key={id}
            style={{
              flexBasis: props.wide && definition.width === 'half' ? '48%' : '100%',
              flexGrow: 1,
              minWidth: 0,
            }}
          >
            {content}
          </View>
        );
      })}
    </View>
  );
}

export function Home({ forms, go }: Pick<TabProps, 'forms' | 'go'>) {
  const {
    data: { settings },
  } = useApp();
  const { width } = useWindowDimensions();
  const wide = width >= dashboardColumnsBreakpoint;
  const currentDate = today();
  const [month, setMonth] = useState(currentDate.slice(0, 7) + '-01');
  const visible = settings.homeOrder.filter((id) => !settings.hiddenCards.includes(id));
  const props = { currentDate, month, onMonthChange: setMonth, forms, go, wide };

  return (
    <Page floatingAction>
      <PageHeader title="Overview" />
      {visible.length > 0 ? (
        <DashboardSections sections={visible} {...props} />
      ) : (
        <Card title="All dashboard cards are hidden">
          <Button title="Open Settings" secondary onPress={() => go('Settings')} />
        </Card>
      )}
    </Page>
  );
}
