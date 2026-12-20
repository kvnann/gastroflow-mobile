import { resources } from '@kvnann/gastroflow-i18n';
import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import { balanceLines } from './balance-format';

const i18n = i18next.createInstance();
void i18n.init({
  resources: { de: resources.de, en: resources.en },
  lng: 'de',
  fallbackLng: 'de',
  ns: ['absences'],
  initAsync: false,
  interpolation: { escapeValue: false },
});
const t = i18n.t.bind(i18n);

const balance = {
  memberId: '0196a000-0000-7000-8000-000000000001',
  year: 2027,
  allowance: 24,
  carriedOver: 3,
  carryOverUsed: 0,
  carryOverExpired: 0,
  carryOverExpiresOn: '2027-03-31',
  adjustments: 0,
  taken: 4,
  planned: 5,
  requested: 1,
  remaining: 2.5,
};

describe('balanceLines', () => {
  it('shows half days with the locale decimal and the carry-over deadline', () => {
    const { rows, carryOverNote } = balanceLines(balance, t, 'de');
    expect(rows.find((row) => row.key === 'remaining')?.value).toBe('2,5 Tage');
    expect(rows.find((row) => row.key === 'carriedOver')?.value).toBe('3 Tage');
    expect(carryOverNote).toBe('Übertrag verfällt am 31.03.2027');
  });

  it('has no deadline note without carried-over days or a deadline', () => {
    expect(balanceLines({ ...balance, carriedOver: 0 }, t, 'de').carryOverNote).toBeNull();
    expect(
      balanceLines({ ...balance, carryOverExpiresOn: null }, t, 'de').carryOverNote,
    ).toBeNull();
  });
});
