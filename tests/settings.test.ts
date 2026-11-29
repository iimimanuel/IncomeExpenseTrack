import { describe, expect, it } from 'vitest';
import { defaultSettings, restoreSettings } from '../src/data/settings';

describe('saved settings', () => {
  it('uses six months by default and restores the one-year chart preference', () => {
    expect(restoreSettings({}).monthlyTrendMonths).toBe(6);
    expect(restoreSettings({ monthlyTrendMonths: 12 }).monthlyTrendMonths).toBe(12);
    expect(restoreSettings({ monthlyTrendMonths: 24 }).monthlyTrendMonths).toBe(6);
  });

  it('discards the legacy language preference and restores the other settings', () => {
    const saved = { language: 'ar', currency: 'IDR', theme: 'dark' as const };
    expect(restoreSettings(saved)).toEqual({
      ...defaultSettings(),
      currency: 'IDR',
      theme: 'dark',
    });
  });

  it('restores the chosen palette independently of the appearance mode', () => {
    const saved = { colorTheme: 'persona4', theme: 'dark' as const };
    expect(restoreSettings(saved)).toMatchObject(saved);
    expect(restoreSettings({ colorTheme: 'stale', theme: 'light' })).toMatchObject({
      colorTheme: defaultSettings().colorTheme,
      theme: 'light',
    });
  });

  it('keeps the saved dashboard order and adds cash flow to legacy layouts', () => {
    const legacy = restoreSettings({
      homeOrder: ['Accounts', 'Recent activity', 'Accounts', 'Removed card'],
      hiddenCards: ['Categories', 'Loans', 'Removed card'],
    });
    expect(legacy.homeOrder.slice(0, 3)).toEqual(['Cash flow', 'Accounts', 'Recent activity']);
    expect(legacy.homeOrder).toHaveLength(defaultSettings().homeOrder.length);
    expect(legacy.hiddenCards).toEqual(['Categories', 'Loans']);
    expect(restoreSettings({ homeOrder: ['Accounts', 'Cash flow'] }).homeOrder.slice(0, 2)).toEqual(
      ['Accounts', 'Cash flow'],
    );
  });
});
