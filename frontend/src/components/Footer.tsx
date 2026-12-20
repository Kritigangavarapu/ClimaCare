import React from 'react';
import { ClimaCareMark } from './Illustrations';
import { ORIGINAL_BACKEND_TOTALS, formatStandardNumber } from '../data/seasons';

interface FooterProps {
  onNavigate: (sectionId: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer
      id="about"
      className="border-t border-[var(--season-border)] bg-[var(--season-surface)]/75 mt-8"
    >
      <div className="max-w-7xl mx-auto px-5 md:px-8 py-14 md:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Brand & Vision */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center gap-2.5 text-[var(--season-ink)]">
              <ClimaCareMark className="w-6 h-6 text-[var(--season-accent)]" />
              <span
                className="text-xl font-semibold tracking-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                ClimaCare
              </span>
            </div>
            <p
              className="text-lg italic text-[var(--season-muted)]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Every Season. Every Condition. Every You.
            </p>
            <p className="text-sm text-[var(--season-muted)] leading-relaxed max-w-md">
              ClimaCare translates multi-decade climate baselines into transparent,
              district-level resource planning stories so communities, planners, and judges can
              immediately see where need is greatest and where shortages remain.
            </p>
          </div>

          {/* Data Integrity Note */}
          <div className="lg:col-span-5 space-y-3 text-xs text-[var(--season-muted)] leading-relaxed">
            <h3 className="text-sm font-semibold text-[var(--season-ink)]">
              Data integrity & scope
            </h3>
            <p>
              Historical baseline covers <strong className="text-[var(--season-ink)]">{ORIGINAL_BACKEND_TOTALS.baselinePeriod}</strong>;
              evaluation year is <strong className="text-[var(--season-ink)]">{ORIGINAL_BACKEND_TOTALS.evaluationYear}</strong> across{' '}
              <strong className="text-[var(--season-ink)]">{ORIGINAL_BACKEND_TOTALS.districtsAssessed} districts</strong> using verified
              Census 2011 district topology (36 states and union territories). Population matching
              reaches approximately <strong className="text-[var(--season-ink)]">{ORIGINAL_BACKEND_TOTALS.populationMatchedPct}%</strong>.
            </p>
            <p>
              Original backend totals are preserved verbatim:{' '}
              <span className="font-mono tabular-nums">
                {formatStandardNumber(ORIGINAL_BACKEND_TOTALS.required)} required ·{' '}
                {formatStandardNumber(ORIGINAL_BACKEND_TOTALS.allocated)} allocated ·{' '}
                {formatStandardNumber(ORIGINAL_BACKEND_TOTALS.unmet)} unmet (
                {ORIGINAL_BACKEND_TOTALS.coveragePct}%)
              </span>
              . When connected, resource inventory and allocation figures come from the WinterAid
              backend; offline demo values are illustrative. Exposure values are modeled estimates,
              not confirmed casualties or real-world deliveries.
            </p>
          </div>

          {/* Quick Navigation */}
          <div className="lg:col-span-2">
            <h3 className="text-sm font-semibold text-[var(--season-ink)] mb-3">Explore</h3>
            <ul className="space-y-2 text-sm text-[var(--season-muted)]">
              {[
                { id: 'overview', label: 'Overview' },
                { id: 'explore', label: 'Explore India' },
                { id: 'resources', label: 'Resources' },
                { id: 'simulator', label: 'Impact Simulator' },
                { id: 'how-it-works', label: 'How It Works' },
              ].map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className="hover:text-[var(--season-ink)] transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[var(--season-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--season-muted)]">
          <span>ClimaCare Climate Relief & Resource Allocation Platform</span>
          <span>Seasonal filtering reflects 2024 annual classifications · No live telemetry or payments</span>
        </div>
      </div>
    </footer>
  );
}
