import { Moon, ShieldCheck, Sun } from 'lucide-react'
import { useEffect } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/cn'
import { useTheme } from '@/lib/theme'

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="8" className="fill-fg" />
        <rect x="8" y="8" width="7" height="7" rx="1.5" className="fill-bg" />
        <rect x="17" y="8" width="7" height="7" rx="1.5" className="fill-bg opacity-50" />
        <rect x="8" y="17" width="7" height="7" rx="1.5" className="fill-bg opacity-50" />
        <rect x="17" y="17" width="7" height="7" rx="1.5" className="fill-bg" />
      </svg>
      Local Tools
    </Link>
  )
}

function ThemeToggle() {
  const { theme, toggle } = useTheme()
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
      className="grid size-9 cursor-pointer place-items-center rounded-lg text-muted transition hover:bg-subtle hover:text-fg"
    >
      {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  )
}

const YEAR = new Date().getFullYear()

const navClass = ({ isActive }: { isActive: boolean }) =>
  cn('rounded-lg px-3 py-1.5 text-sm transition', isActive ? 'text-fg' : 'text-muted hover:text-fg')

export function Layout() {
  const { pathname } = useLocation()

  useEffect(() => {
    track('pageview', { path: pathname })
  }, [pathname])

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b bg-bg/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo />
          <nav className="flex items-center gap-1">
            <NavLink to="/" end className={navClass}>
              Tools
            </NavLink>
            <NavLink to="/privacy" className={navClass}>
              Privacy
            </NavLink>
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <Outlet />
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-muted sm:flex-row sm:px-6">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-3.5" />
            Everything runs in your browser. Your files never leave your device.
          </span>
          <span>&copy; {YEAR} Local Tools</span>
        </div>
      </footer>
      <ScrollRestoration />
    </div>
  )
}
