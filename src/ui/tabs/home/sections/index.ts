import type { ComponentType } from 'react';
import type { DashboardSectionId } from '../../../../data/dashboard-layout';
import type { DashboardSectionProps } from '../types';
import { AccountsSection } from './accounts';
import { CashFlowSection } from './cash-flow';
import { CategoriesSection } from './categories';
import { DailySpendingSection } from './daily-spending';
import { IncomeVsSpendingSection } from './income-vs-spending';
import { LoansSection } from './loans';
import { MerchantsSection } from './merchants';
import { MonthComparisonSection } from './month-comparison';
import { MonthlyTrendSection } from './monthly-trend';
import { RecentActivitySection } from './recent-activity';
import { SavingsCirclesSection } from './savings-circles';
import { WeekdayAveragesSection } from './weekday-averages';

export const sectionComponents: Record<DashboardSectionId, ComponentType<DashboardSectionProps>> = {
  'Cash flow': CashFlowSection,
  'Monthly trend': MonthlyTrendSection,
  'Daily spending': DailySpendingSection,
  Accounts: AccountsSection,
  'Recent activity': RecentActivitySection,
  Loans: LoansSection,
  'Savings circles': SavingsCirclesSection,
  Categories: CategoriesSection,
  Merchants: MerchantsSection,
  'Income vs spending': IncomeVsSpendingSection,
  'Month comparison': MonthComparisonSection,
  'Weekday averages': WeekdayAveragesSection,
};
