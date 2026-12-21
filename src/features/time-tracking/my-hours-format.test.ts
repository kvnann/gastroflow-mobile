import type { MyTimeEntry } from '@kvnann/gastroflow-contracts';
import { describe, expect, it } from 'vitest';
import {
  formatEntryTimes,
  formatHours,
  groupByDay,
  hasSeveralStores,
  monthSummary,
  recentMonths,
} from './my-hours-format';

const STORE_A = '0196a000-0000-7000-8000-00000000000a';
const STORE_B = '0196a000-0000-7000-8000-00000000000b';
const zone = (): string => 'Europe/Berlin';

let counter = 0;
function entry(over: Partial<MyTimeEntry>): MyTimeEntry {
  counter += 1;
  return {
    storeName: 'Hauptbahnhof',
    key: `0196a000-0000-7000-8000-${String(counter).padStart(12, '0')}`,
    memberId: '0196a000-0000-7000-8000-0000000000ff',
    storeId: STORE_A,
    workDate: '2027-01-12',
    startAt: '2027-01-12T07:00:00.000Z',
    endAt: '2027-01-12T15:00:00.000Z',
    breaks: [],
    state: 'out',
    workedMinutes: 480,
    breakMinutes: 0,
    plannedMinutes: 480,
    plannedOverlapMinutes: 480,
    unplannedMinutes: 0,
    unplanned: { status: 'none', approvedMinutes: 0, rejectedMinutes: 0, pendingMinutes: 0 },
    shiftIds: [],
    flags: [],
    corrected: false,
    locked: false,
    version: 1,
    ...over,
  };
}

describe('groupByDay', () => {
  it('keeps a night entry under the day it started', () => {
    // 31.01. 20:00 to 01.02. 02:00 in Berlin.
    const night = entry({
      startAt: '2027-01-31T19:00:00.000Z',
      endAt: '2027-02-01T01:00:00.000Z',
      workedMinutes: 360,
    });
    const groups = groupByDay([night], zone);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ date: '2027-01-31', workedMinutes: 360 });
  });

  it('lists the newest day first, entries of a day by start, and adds up the day', () => {
    const early = entry({
      startAt: '2027-01-12T05:00:00.000Z',
      endAt: '2027-01-12T09:00:00.000Z',
      workedMinutes: 240,
    });
    const late = entry({
      startAt: '2027-01-12T15:00:00.000Z',
      endAt: '2027-01-12T19:00:00.000Z',
      workedMinutes: 200,
    });
    const other = entry({ startAt: '2027-01-13T07:00:00.000Z', endAt: '2027-01-13T15:00:00.000Z' });
    const groups = groupByDay([late, other, early], zone);
    expect(groups.map((g) => g.date)).toEqual(['2027-01-13', '2027-01-12']);
    expect(groups[1]?.entries.map((e) => e.key)).toEqual([early.key, late.key]);
    expect(groups[1]?.workedMinutes).toBe(440);
  });

  it("uses the zone of each entry's store", () => {
    // 23:30 UTC is already the next day in Berlin but not in a zone behind UTC.
    const e = entry({ startAt: '2027-01-12T23:30:00.000Z', endAt: null, storeId: STORE_B });
    const groups = groupByDay([e], (id) => (id === STORE_B ? 'America/New_York' : 'Europe/Berlin'));
    expect(groups[0]?.date).toBe('2027-01-12');
    expect(groupByDay([e], zone)[0]?.date).toBe('2027-01-13');
  });
});

describe('monthSummary', () => {
  it('adds worked time and splits unplanned time into approved and pending', () => {
    const entries = [
      entry({ workedMinutes: 480 }),
      entry({
        workedMinutes: 510,
        unplannedMinutes: 90,
        unplanned: { status: 'mixed', approvedMinutes: 60, rejectedMinutes: 0, pendingMinutes: 30 },
      }),
      entry({
        workedMinutes: 100,
        unplannedMinutes: 100,
        unplanned: {
          status: 'rejected',
          approvedMinutes: 0,
          rejectedMinutes: 100,
          pendingMinutes: 0,
        },
      }),
    ];
    expect(monthSummary(entries)).toEqual({
      workedMinutes: 1090,
      approvedUnplannedMinutes: 60,
      pendingUnplannedMinutes: 30,
    });
  });

  it('is zero for an empty month', () => {
    expect(monthSummary([])).toEqual({
      workedMinutes: 0,
      approvedUnplannedMinutes: 0,
      pendingUnplannedMinutes: 0,
    });
  });
});

describe('formatHours', () => {
  it('writes hours and minutes with the unit', () => {
    expect(formatHours(450, 'de')).toBe('7:30 h');
    expect(formatHours(450, 'en')).toBe('7:30 h');
    expect(formatHours(5, 'de')).toBe('0:05 h');
    expect(formatHours(10_245, 'de')).toBe('170:45 h');
  });
});

describe('hasSeveralStores', () => {
  it('is true only when the month has entries of two stores', () => {
    expect(hasSeveralStores([entry({}), entry({})])).toBe(false);
    expect(hasSeveralStores([entry({}), entry({ storeId: STORE_B, storeName: 'Altstadt' })])).toBe(
      true,
    );
    expect(hasSeveralStores([])).toBe(false);
  });
});

describe('recentMonths', () => {
  it('lists the current month and the twelve before it, newest first', () => {
    const months = recentMonths('2027-02-15');
    expect(months).toHaveLength(13);
    expect(months[0]).toBe('2027-02');
    expect(months[1]).toBe('2027-01');
    expect(months[2]).toBe('2026-12');
    expect(months[12]).toBe('2026-02');
  });
});

describe('formatEntryTimes', () => {
  it('shows the local clock times and marks an end on the next day', () => {
    const night = entry({ startAt: '2027-01-31T19:00:00.000Z', endAt: '2027-02-01T01:00:00.000Z' });
    expect(formatEntryTimes(night, 'Europe/Berlin', 'läuft')).toBe('20:00–02:00 (+1)');
    expect(formatEntryTimes(entry({}), 'Europe/Berlin', 'läuft')).toBe('08:00–16:00');
  });

  it('names an open entry instead of an end time', () => {
    expect(formatEntryTimes(entry({ endAt: null }), 'Europe/Berlin', 'läuft')).toBe('08:00–läuft');
  });
});
