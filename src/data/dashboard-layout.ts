type SectionDefinition = {
  id: string;
  width: 'half' | 'full';
  standalone?: true;
};

// This order is used for new dashboards. Saved dashboards keep their own order.
export const dashboardSections = [
  { id: 'Cash flow', width: 'full', standalone: true },
  { id: 'Monthly trend', width: 'half' },
  { id: 'Daily spending', width: 'half' },
  { id: 'Accounts', width: 'half' },
  { id: 'Recent activity', width: 'half' },
  { id: 'Loans', width: 'half' },
  { id: 'Savings circles', width: 'half' },
  { id: 'Categories', width: 'half' },
  { id: 'Merchants', width: 'half' },
  { id: 'Income vs spending', width: 'half' },
  { id: 'Month comparison', width: 'half' },
  { id: 'Weekday averages', width: 'half' },
] as const satisfies readonly SectionDefinition[];

export type DashboardSectionId = (typeof dashboardSections)[number]['id'];

export const dashboardColumnsBreakpoint = 1040;
export const compactChartGroup = {
  title: 'Spending and income',
  sections: ['Monthly trend', 'Daily spending'],
} as const satisfies { title: string; sections: readonly DashboardSectionId[] };

const definitions = new Map<DashboardSectionId, SectionDefinition>(
  dashboardSections.map((section) => [section.id, section]),
);

export function dashboardSection(id: DashboardSectionId): SectionDefinition {
  return definitions.get(id)!;
}

export const defaultDashboardOrder = () => dashboardSections.map(({ id }) => id);

function knownSections(value: unknown): DashboardSectionId[] {
  if (!Array.isArray(value)) return [];
  const known = value.filter((id): id is DashboardSectionId => definitions.has(id));
  return [...new Set(known)];
}

export function restoreDashboardOrder(value: unknown): DashboardSectionId[] {
  const saved = knownSections(value);
  // Older layouts had a fixed cash-flow section above the saved list.
  if (!saved.includes('Cash flow')) saved.unshift('Cash flow');
  return [...saved, ...defaultDashboardOrder().filter((id) => !saved.includes(id))];
}

export function restoreHiddenDashboardSections(value: unknown): DashboardSectionId[] {
  return knownSections(value);
}
