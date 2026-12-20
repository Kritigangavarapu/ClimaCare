import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { ClimaCareMark } from './Illustrations';

interface NavbarProps {
  activeSection: string;
  onNavigate: (sectionId: string) => void;
}

const NAV_LINKS = [
  { id: 'overview', label: 'Overview' },
  { id: 'explore', label: 'Explore India' },
  { id: 'resources', label: 'Resources' },
  { id: 'simulator', label: 'Impact Simulator' },
  { id: 'about', label: 'About' },
];

export function Navbar({ activeSection, onNavigate }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleClick = (id: string) => {
    setMobileOpen(false);
    onNavigate(id);
  };

  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-[var(--season-bg)]/85 border-b border-[var(--season-border)]/70 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand mark */}
        <button
          type="button"
          onClick={() => handleClick('overview')}
          className="flex items-center gap-2.5 text-[var(--season-ink)] hover:opacity-80 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          aria-label="ClimaCare Home"
        >
          <ClimaCareMark className="w-6 h-6 text-[var(--season-accent)]" />
          <span
            className="text-xl font-semibold tracking-tight whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            ClimaCare
          </span>
        </button>

        {/* Zone 2: Clean single-line typography navigation */}
        <nav className="hidden lg:flex items-center gap-7" aria-label="Primary navigation">
          {NAV_LINKS.map((link) => {
            const isActive = activeSection === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleClick(link.id)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[var(--season-ink)]'
                    : 'text-[var(--season-muted)] hover:text-[var(--season-ink)]'
                }`}
              >
                {link.label}
                {isActive && (
                  <motion.span
                    layoutId="nav-active-underline"
                    className="absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-[var(--season-accent)] rounded-full"
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleClick('explore')}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold rounded-full bg-[var(--season-accent)] text-[var(--season-accent-ink)] hover:bg-[var(--season-accent-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Explore India
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-full text-[var(--season-ink)] hover:bg-[var(--season-surface-alt)] transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="lg:hidden overflow-hidden border-t border-[var(--season-border)] bg-[var(--season-surface)]"
            aria-label="Mobile navigation"
          >
            <div className="px-5 py-3 flex flex-col">
              {NAV_LINKS.map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleClick(link.id)}
                  className={`py-3 text-left text-base font-medium border-b border-[var(--season-border)]/50 last:border-b-0 min-h-[44px] cursor-pointer ${
                    activeSection === link.id
                      ? 'text-[var(--season-accent)]'
                      : 'text-[var(--season-ink)]'
                  }`}
                >
                  {link.label}
                </button>
              ))}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
