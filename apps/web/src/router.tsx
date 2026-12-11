import { createRootRoute, createRoute, createRouter } from '@tanstack/react-router'
import { Layout } from './Layout'
import { LeadsPage } from './pages/LeadsPage'
import { ManagerPage } from './pages/ManagerPage'
import { ChecksPage } from './pages/ChecksPage'
import { DialogsPage } from './pages/DialogsPage'
import { ProductsPage } from './pages/ProductsPage'

const rootRoute = createRootRoute({ component: Layout })

const routeTree = rootRoute.addChildren([
  createRoute({ getParentRoute: () => rootRoute, path: '/', component: LeadsPage }),
  createRoute({ getParentRoute: () => rootRoute, path: '/manager', component: ManagerPage }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: '/checks',
    component: ChecksPage,
    validateSearch: (search: Record<string, unknown>): { run?: string } =>
      typeof search.run === 'string' ? { run: search.run } : {},
  }),
  createRoute({ getParentRoute: () => rootRoute, path: '/dialogs', component: DialogsPage }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: '/dialogs/$id',
    component: DialogsPage,
    validateSearch: (search: Record<string, unknown>): { at?: string } =>
      typeof search.at === 'string' ? { at: search.at } : {},
  }),
  createRoute({ getParentRoute: () => rootRoute, path: '/products', component: ProductsPage }),
])

export const router = createRouter({ routeTree })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
