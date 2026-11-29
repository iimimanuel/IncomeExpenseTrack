import React, { type ComponentType } from 'react';
import { Activity } from './tabs/activity';
import { Budgets } from './tabs/budgets';
import { Categories } from './tabs/categories';
import { Home } from './tabs/home';
import { Loans } from './tabs/loans';
import { Merchants } from './tabs/merchants';
import { MoreScreen } from './tabs/more';
import { Recurring } from './tabs/recurring';
import { SavingsCircles } from './tabs/savings-circles';
import { Settings } from './tabs/settings';
import type { Screen, TabProps } from './tabs/tab-config';

const tabs: Record<Screen, ComponentType<TabProps>> = {
  Home,
  Activity,
  Budgets,
  Recurring,
  Loans,
  'Savings circles': SavingsCircles,
  Categories,
  Merchants,
  Settings,
};

export function Screens({
  screen,
  showingMore,
  ...props
}: TabProps & { screen: Screen; showingMore: boolean }) {
  const Tab = showingMore ? MoreScreen : tabs[screen];
  return <Tab {...props} />;
}
