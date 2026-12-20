import { z } from 'zod';
import type { NotificationRoute } from '@/features/push/notification-route';

const idSchema = z.uuid();
const weekSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/**
 * The in-app destination of a path (with query) that is safe to remember across a sign-in, or
 * null. Only these screens may be resumed; anything else, such as the profile, is dropped.
 */
export function parseAppLink(href: string): NotificationRoute | null {
  let url: URL;
  try {
    url = new URL(href, 'app://link');
  } catch {
    return null;
  }
  const path = url.pathname.replace(/\/+$/, '');
  const shift = /^\/shift\/([^/]+)$/.exec(path);
  if (shift?.[1] !== undefined) {
    const shiftId = idSchema.safeParse(decodeURIComponent(shift[1]));
    const businessId = idSchema.safeParse(url.searchParams.get('businessId'));
    const storeId = idSchema.safeParse(url.searchParams.get('storeId'));
    if (!shiftId.success || !businessId.success || !storeId.success) return null;
    return {
      pathname: '/shift/[shiftId]',
      params: { shiftId: shiftId.data, businessId: businessId.data, storeId: storeId.data },
    };
  }
  const form = /^\/availability\/([^/]+)$/.exec(path);
  if (form?.[1] !== undefined) {
    const requestId = idSchema.safeParse(decodeURIComponent(form[1]));
    const businessId = idSchema.safeParse(url.searchParams.get('businessId'));
    const storeId = idSchema.safeParse(url.searchParams.get('storeId'));
    if (!requestId.success || !businessId.success || !storeId.success) return null;
    return {
      pathname: '/availability/[requestId]',
      params: { requestId: requestId.data, businessId: businessId.data, storeId: storeId.data },
    };
  }
  if (path === '/availability') return { pathname: '/availability' };
  if (path === '/vacation') return { pathname: '/vacation' };
  if (path === '/claims') return { pathname: '/claims' };
  if (path === '/notifications') return { pathname: '/notifications' };
  if (path === '/plan') {
    const week = weekSchema.safeParse(url.searchParams.get('week'));
    return { pathname: '/plan', params: week.success ? { week: week.data } : {} };
  }
  return null;
}

/** The path and query of a route, the form `parseAppLink` reads back. */
export function appLinkHref(route: NotificationRoute): string {
  switch (route.pathname) {
    case '/shift/[shiftId]': {
      const { shiftId, businessId, storeId } = route.params;
      return `/shift/${encodeURIComponent(shiftId)}?${new URLSearchParams({ businessId, storeId }).toString()}`;
    }
    case '/availability/[requestId]': {
      const { requestId, businessId, storeId } = route.params;
      return `/availability/${encodeURIComponent(requestId)}?${new URLSearchParams({ businessId, storeId }).toString()}`;
    }
    case '/plan':
      return route.params.week === undefined ? '/plan' : `/plan?week=${route.params.week}`;
    default:
      return route.pathname;
  }
}
