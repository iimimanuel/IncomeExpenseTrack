import React from 'react';
import { View } from 'react-native';
import { Card, Page, PageHeader } from '../components';
import { NavItem } from '../navigation';
import { moreTabs, type Screen } from './tab-config';

export function MoreScreen({ go }: { go: (screen: Screen) => void }) {
  return (
    <Page>
      <PageHeader title="More" />
      <Card>
        <View>
          {moreTabs.map(({ screen, icon }) => (
            <NavItem key={screen} label={screen} icon={icon} onPress={() => go(screen)} />
          ))}
        </View>
      </Card>
    </Page>
  );
}
