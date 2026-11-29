import type { IconName } from '../components';
import type { EditorSpec } from '../editor';
import type { Forms } from '../forms';

type Destination = { screen: string; icon: IconName; newEntry?: true };

export const primaryTabs = [
  { screen: 'Home', icon: 'home', newEntry: true },
  { screen: 'Activity', icon: 'list', newEntry: true },
  { screen: 'Budgets', icon: 'pie-chart' },
] as const satisfies readonly Destination[];

export const moreTabs = [
  { screen: 'Recurring', icon: 'repeat' },
  { screen: 'Loans', icon: 'trending-up' },
  { screen: 'Savings circles', icon: 'users' },
  { screen: 'Categories', icon: 'tag' },
  { screen: 'Merchants', icon: 'shopping-bag' },
  { screen: 'Settings', icon: 'settings' },
] as const satisfies readonly Destination[];

type Tab = (typeof primaryTabs)[number] | (typeof moreTabs)[number];
export type Screen = Tab['screen'];
export type TabDestination = { screen: Screen; icon: IconName };
export type TabProps = {
  forms: Forms;
  go: (screen: Screen) => void;
  edit: (spec: EditorSpec) => void;
};

export function hasNewEntryButton(screen: Screen): boolean {
  return [...primaryTabs, ...moreTabs].some((tab) => tab.screen === screen && 'newEntry' in tab);
}
