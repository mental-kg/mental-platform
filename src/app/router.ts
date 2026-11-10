import { createRouter } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';
import { routerBasepath } from '@/shared/config';
export const router = createRouter({
  routeTree,
  basepath: routerBasepath,
  defaultPreload: 'intent',
  scrollRestoration: true,
});
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
