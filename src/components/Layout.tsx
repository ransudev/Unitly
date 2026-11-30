import { Link, NavLink, Outlet } from 'react-router-dom';

const navLinks = [
  { to: '/calculator', label: 'Calculator', shortLabel: 'Calculator' },
  { to: '/schedule', label: 'Schedule', shortLabel: 'Schedule' },
  { to: '/how-it-works', label: 'How QPI Works', shortLabel: 'How' },
];

export default function Layout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="relative isolate">
        {/*
         * Blue band behind the header and page title. It fades into the canvas
         * (see .band in index.css), and page cards start on top of it.
         */}
        <div aria-hidden className="band absolute inset-x-0 top-0 -z-10 h-[24rem] sm:h-[28rem]" />

        <header>
          <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-2 px-4 sm:h-16 sm:px-6">
            <Link
              to="/"
              className="flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight text-white sm:text-xl"
            >
              <img
                src="/logo.svg"
                alt=""
                width={28}
                height={28}
                className="size-7 rounded-lg ring-1 ring-white/30 sm:size-8"
              />
              <span>
                Unit<span className="text-sky-200">ly</span>
              </span>
            </Link>
            <nav className="flex gap-0.5 text-sm sm:gap-1">
              {navLinks.map(({ to, label, shortLabel }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `whitespace-nowrap rounded-full px-2.5 py-1.5 transition-colors sm:px-3 ${
                      isActive
                        ? 'bg-white/15 font-medium text-white ring-1 ring-white/20 ring-inset'
                        : 'text-white/70 hover:text-white'
                    }`
                  }
                >
                  <span className="sm:hidden">{shortLabel}</span>
                  <span className="hidden sm:inline">{label}</span>
                </NavLink>
              ))}
            </nav>
          </div>
        </header>

        <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-10 sm:px-6 sm:pt-10 sm:pb-14">
          <Outlet />
        </main>
      </div>

      <footer className="mt-auto border-t border-line">
        <p className="mx-auto max-w-3xl px-4 py-6 text-center text-xs text-ink-muted sm:px-6">
          Unofficial student project. Not affiliated with Ateneo de Davao University.
        </p>
      </footer>
    </div>
  );
}
