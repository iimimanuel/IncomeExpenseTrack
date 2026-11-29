import type { TabProps } from '../tab-config';

export type DashboardSectionProps = Pick<TabProps, 'forms' | 'go'> & {
  currentDate: string;
  month: string;
  onMonthChange: (month: string) => void;
  wide: boolean;
};
