import { createRouter } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';
import { track } from '@/shared/lib/analytics';
export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  scrollRestoration: true,
});
let viewedPath: string | undefined;
router.subscribe('onResolved', ({ toLocation }) => {
  const path = toLocation.pathname;
  if (path !== viewedPath) {
    viewedPath = path;
    track('page_view', { path });
  }
});
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
  interface HistoryState {
    accountNotice?: 'password-changed' | 'deletion-requested';
  }
}
