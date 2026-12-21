import { resources } from '@kvnann/gastroflow-i18n';
import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import { notificationText, type RenderableNotification } from './notification-text';

const i18n = i18next.createInstance();
void i18n.init({
  resources: { de: resources.de, en: resources.en },
  lng: 'de',
  fallbackLng: 'de',
  ns: ['notifications', 'absences'],
  initAsync: false,
  interpolation: { escapeValue: false },
});
const t = i18n.t.bind(i18n);

const S = '0196a000-0000-7000-8000-000000000002';
const X = '0196a000-0000-7000-8000-000000000003';
const slot = {
  storeId: S,
  storeName: 'Stammhaus',
  date: '2026-12-15',
  startTime: '10:00',
  endTime: '18:00',
};

function shiftChanged(
  previous: { date: string; startTime: string; endTime: string } | null,
): RenderableNotification {
  return { type: 'shift.changed', payload: { ...slot, shiftId: X, previous } };
}

describe('notificationText for time corrections', () => {
  const payload = {
    correctionId: '0196a000-0000-7000-8000-000000000009',
    memberName: 'Lena Fischer',
    workDate: '2027-01-12',
    postLock: false,
    reason: 'Tablet war aus',
    storeId: S,
    storeName: 'Stammhaus',
  };

  it('names the member, the day and the reason', () => {
    const { title, body } = notificationText(
      t,
      { type: 'time_correction.created', payload },
      'de',
      'Europe/Berlin',
    );
    expect(title).toBe('Zeitkorrektur in Stammhaus');
    expect(body).toContain('Lena Fischer');
    expect(body).toContain('Tablet war aus');
  });

  it('uses the post-lock text after a month close', () => {
    const { body } = notificationText(
      t,
      { type: 'time_correction.created', payload: { ...payload, postLock: true } },
      'de',
      'Europe/Berlin',
    );
    expect(body).toContain('Monatsabschluss');
  });
});

describe('notificationText', () => {
  it('shows old and new time of a changed shift', () => {
    const { title, body } = notificationText(
      t,
      shiftChanged({ date: '2026-12-14', startTime: '09:00', endTime: '17:00' }),
      'de',
      'Europe/Berlin',
    );
    expect(title).toBe('Schicht in Stammhaus geändert');
    expect(body).toContain('10:00–18:00');
    expect(body).toContain('09:00–17:00');
    expect(body).toContain('Di');
    expect(body).toContain('Mo');
  });

  it('uses the short text for a changed shift without a previous slot', () => {
    const { body } = notificationText(t, shiftChanged(null), 'de', 'Europe/Berlin');
    expect(body).toContain('10:00–18:00');
    expect(body).not.toContain('vorher');
  });

  it('lists the week range and counts the shifts of a published plan', () => {
    const { body } = notificationText(
      t,
      {
        type: 'shift_plan.published',
        payload: { storeId: S, storeName: 'Stammhaus', weekStarts: ['2026-12-14'], shiftCount: 1 },
      },
      'de',
      'Europe/Berlin',
    );
    expect(body).toContain('14.12. – 20.12.');
    expect(body).toContain('1 Schicht');
  });

  it('shows the reason of a manager rejection', () => {
    const { body } = notificationText(
      t,
      {
        type: 'shift_claim.rejected',
        payload: {
          ...slot,
          shiftId: X,
          claimId: X,
          reasonCode: 'manager',
          reason: 'Team ist voll',
        },
      },
      'de',
      'Europe/Berlin',
    );
    expect(body).toContain('Team ist voll');
  });

  it('names the claimant of a new claim', () => {
    const { body } = notificationText(
      t,
      {
        type: 'shift_claim.created',
        payload: { ...slot, shiftId: X, claimId: X, claimantName: 'Lena Hoffmann' },
      },
      'de',
      'Europe/Berlin',
    );
    expect(body).toContain('Lena Hoffmann');
  });

  it('names the deadline of an availability reminder in the store zone', () => {
    const { title, body } = notificationText(
      t,
      {
        type: 'availability_request.reminder',
        payload: {
          storeId: S,
          storeName: 'Stammhaus',
          requestId: X,
          from: '2027-01-04',
          to: '2027-01-10',
          deadline: '2026-12-28T22:30:00.000Z',
        },
      },
      'de',
      'Europe/Berlin',
    );
    expect(title).toContain('Stammhaus');
    expect(body).toContain('23:30');
  });

  it('names the absence type and the reason of a rejection', () => {
    const { body } = notificationText(
      t,
      {
        type: 'absence.rejected',
        payload: {
          storeId: S,
          storeName: 'Stammhaus',
          absenceId: X,
          type: 'vacation',
          from: '2027-03-30',
          to: '2027-04-02',
          reason: 'Inventur',
        },
      },
      'de',
      'Europe/Berlin',
    );
    expect(body).toContain('Urlaub');
    expect(body).toContain('Inventur');
  });
});
