import { createRootRoute, Outlet } from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools'
import { DesktopProvider } from '@/state/desktop-store'

export const Route = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  return (
    <DesktopProvider>
      <div className="h-screen w-screen overflow-hidden bg-ub-grey text-foreground">
        <Outlet />
        {import.meta.env.DEV ? <TanStackRouterDevtools position="bottom-right" /> : null}
      </div>
    </DesktopProvider>
  )
}
