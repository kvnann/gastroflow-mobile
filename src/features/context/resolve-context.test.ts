import type { Membership } from '@kvnann/gastroflow-contracts';
import { describe, expect, test } from 'vitest';
import {
  isContextScopedQuery,
  hasOnlyArchivedStores,
  isStaleBusinessQuery,
  parseLastContext,
  planContextSwitch,
  resolveContext,
  serializeContext,
} from './resolve-context';

interface Spec {
  biz: string;
  stores: string[];
  archived?: string[];
}

function m({ biz, stores, archived = [] }: Spec): Membership {
  const store = (id: string, status: 'active' | 'archived') => ({
    id,
    name: `Store ${id}`,
    role: 'worker' as const,
    status,
  });
  return {
    business: { id: biz, displayName: `Business ${biz}`, status: 'active' },
    memberId: `member-${biz}`,
    isOwner: false,
    clockCode: 1234,
    hasPin: false,
    stores: [
      ...stores.map((id) => store(id, 'active')),
      ...archived.map((id) => store(id, 'archived')),
    ],
  };
}

describe('resolveContext', () => {
  test('keeps a valid last context', () => {
    const memberships = [m({ biz: 'b1', stores: ['s1'] }), m({ biz: 'b2', stores: ['s2', 's3'] })];
    expect(resolveContext(memberships, { businessId: 'b2', storeId: 's3' })).toEqual({
      businessId: 'b2',
      storeId: 's3',
    });
  });

  test('without a last context uses the first store of the first membership', () => {
    const memberships = [m({ biz: 'b1', stores: ['s1', 's2'] }), m({ biz: 'b2', stores: ['s3'] })];
    expect(resolveContext(memberships, null)).toEqual({ businessId: 'b1', storeId: 's1' });
  });

  test('a last store the user no longer has falls back to the first valid membership', () => {
    expect(
      resolveContext([m({ biz: 'b1', stores: ['s1'] })], { businessId: 'b1', storeId: 'gone' }),
    ).toEqual({ businessId: 'b1', storeId: 's1' });
  });

  test('a last business the user left falls back to the first valid membership', () => {
    expect(
      resolveContext([m({ biz: 'b1', stores: ['s1'] })], { businessId: 'left', storeId: 's9' }),
    ).toEqual({ businessId: 'b1', storeId: 's1' });
  });

  test('a store of another business does not match the last context', () => {
    const memberships = [m({ biz: 'b1', stores: ['s1'] }), m({ biz: 'b2', stores: ['s2'] })];
    expect(resolveContext(memberships, { businessId: 'b1', storeId: 's2' })).toEqual({
      businessId: 'b1',
      storeId: 's1',
    });
  });

  test('archived stores are skipped', () => {
    const memberships = [
      m({ biz: 'b1', stores: [], archived: ['old'] }),
      m({ biz: 'b2', stores: ['s2'] }),
    ];
    expect(resolveContext(memberships, { businessId: 'b1', storeId: 'old' })).toEqual({
      businessId: 'b2',
      storeId: 's2',
    });
  });

  test('a business without any active store is never selected', () => {
    expect(resolveContext([m({ biz: 'b1', stores: [], archived: ['old'] })], null)).toBeNull();
  });

  test('no memberships returns null', () => {
    expect(resolveContext([], null)).toBeNull();
    expect(resolveContext([], { businessId: 'b1', storeId: 's1' })).toBeNull();
  });
});

describe('stored context', () => {
  test('round-trips', () => {
    const raw = serializeContext({ businessId: 'b1', storeId: 's1' });
    expect(raw).toBe('{"businessId":"b1","storeId":"s1"}');
    expect(parseLastContext(raw)).toEqual({ businessId: 'b1', storeId: 's1' });
  });

  test.each([
    [null],
    ['not json'],
    ['{"businessId":1}'],
    ['{"businessId":"b1"}'],
    ['null'],
    ['[]'],
  ])('ignores %s', (raw) => {
    expect(parseLastContext(raw)).toBeNull();
  });
});

describe('isContextScopedQuery', () => {
  test('keeps user-level queries and drops everything else', () => {
    expect(isContextScopedQuery(['me'])).toBe(false);
    expect(isContextScopedQuery(['me', 'memberships'])).toBe(false);
    expect(isContextScopedQuery(['stores', 'b1'])).toBe(true);
    expect(isContextScopedQuery(['shifts'])).toBe(true);
    expect(isContextScopedQuery([])).toBe(true);
  });
});

describe('isStaleBusinessQuery', () => {
  test('drops other businesses scoped queries once a business was resolved before', () => {
    expect(isStaleBusinessQuery(['shifts', 'a'], 'a', 'b')).toBe(true);
    expect(isStaleBusinessQuery(['shifts', 'b'], 'a', 'b')).toBe(false);
    expect(isStaleBusinessQuery(['shifts', 'a'], 'a', null)).toBe(true);
  });

  test('keeps everything on first resolution or when the business is unchanged', () => {
    expect(isStaleBusinessQuery(['shifts', 'a'], null, 'a')).toBe(false);
    expect(isStaleBusinessQuery(['shifts', 'a'], 'a', 'a')).toBe(false);
  });

  test('keeps user-level and invitation queries', () => {
    expect(isStaleBusinessQuery(['me', 'memberships'], 'a', 'b')).toBe(false);
    expect(isStaleBusinessQuery(['invitations', 'preview', 't'], 'a', 'b')).toBe(false);
  });
});

describe('hasOnlyArchivedStores', () => {
  test('is true when every store of every business is archived', () => {
    expect(hasOnlyArchivedStores([m({ biz: 'b1', stores: [], archived: ['s1'] })])).toBe(true);
  });

  test('is false without memberships or with an active store', () => {
    expect(hasOnlyArchivedStores([])).toBe(false);
    expect(
      hasOnlyArchivedStores([
        m({ biz: 'b1', stores: [], archived: ['s1'] }),
        m({ biz: 'b2', stores: ['s2'] }),
      ]),
    ).toBe(false);
  });
});

describe('shift query keys', () => {
  test('switching business drops shift queries', () => {
    expect(isStaleBusinessQuery(['b1', 's1', 'shifts', { from: 'x', to: 'y' }], 'b1', 'b2')).toBe(
      true,
    );
    expect(isStaleBusinessQuery(['b1', 'me', 'shifts', { from: 'x', to: 'y' }], 'b1', 'b2')).toBe(
      true,
    );
  });

  test('keeps shift queries of the business that became current', () => {
    expect(isStaleBusinessQuery(['b2', 's1', 'shifts', { from: 'x', to: 'y' }], 'b1', 'b2')).toBe(
      false,
    );
  });
});

describe('planContextSwitch', () => {
  const memberships = [m({ biz: 'b1', stores: ['s1'] }), m({ biz: 'b2', stores: ['s2'] })];

  test('needs no switch without a requested context or when it is current', () => {
    expect(planContextSwitch(memberships, { businessId: 'b1', storeId: 's1' }, {})).toEqual({
      kind: 'none',
    });
    expect(
      planContextSwitch(
        memberships,
        { businessId: 'b1', storeId: 's1' },
        { businessId: 'b1', storeId: 's1' },
      ),
    ).toEqual({ kind: 'none' });
  });

  test('switches when the link points to another store the user has', () => {
    expect(
      planContextSwitch(
        memberships,
        { businessId: 'b1', storeId: 's1' },
        { businessId: 'b2', storeId: 's2' },
      ),
    ).toEqual({ kind: 'switch', businessId: 'b2', storeId: 's2' });
  });

  test('refuses a store the user has no active access to', () => {
    expect(
      planContextSwitch(
        memberships,
        { businessId: 'b1', storeId: 's1' },
        { businessId: 'b2', storeId: 'other' },
      ),
    ).toEqual({ kind: 'unavailable' });
  });

  test('ignores a half-specified link', () => {
    expect(
      planContextSwitch(memberships, { businessId: 'b1', storeId: 's1' }, { businessId: 'b2' }),
    ).toEqual({ kind: 'none' });
  });
});
