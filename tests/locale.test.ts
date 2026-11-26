import { describe, expect, it } from 'vitest';
import { translate } from '../src/ui/locale';

describe('language switch', () => {
  it('leaves English and unknown user text intact', () => {
    expect(translate('Home', 'en')).toBe('Home');
    expect(translate('My own shop', 'ar')).toBe('My own shop');
  });
  it('uses the upstream Arabic strings where they match', () => {
    expect(translate('Home', 'ar')).toBe('الرئيسية');
    expect(translate('Cancel', 'ar')).toBe('إلغاء');
  });
  it('covers port-specific labels and count prefixes', () => {
    expect(translate('Backup & restore', 'ar')).toBe('النسخ الاحتياطي والاستعادة');
    expect(translate('3 entries', 'ar')).toBe('3 عملية');
  });
});
