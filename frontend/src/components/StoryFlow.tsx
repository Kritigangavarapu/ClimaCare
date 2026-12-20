import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { AllocationScenario, SeasonId } from '../types/climate';
import { formatCompact, formatPercent, formatStandardNumber, SEASON_CONFIGS } from '../data/seasons';

interface StoryFlowProps {
  season: SeasonId;
  scenario: AllocationScenario;
  metrics: {
    districtCount: number;
    exposed: number;
    required: number;
    allocated: number;
    unmet: number;
    coveragePct: number;
    coldCount: number;
    heatCount: number;
    rainCount: number;
    normalCount: number;
  };
  onJumpToSection: (id: string) => void;
}

export function StoryFlow({ season, scenario, metrics, onJumpToSection }: StoryFlowProps) {
  const [selectedStep, setSelectedStep] = useState<number>(2);
  const seasonCfg = SEASON_CONFIGS[season];

  const steps = [
    {
      index: 0,
      label: 'Weather Risk',
      value: `${metrics.districtCount}`,
      sub:
        season === 'all'
          ? 'districts evaluated'
          : `${seasonCfg.eventFilter.toLowerCase()} districts`,
      explanation:
        season === 'all'
          ? `Across 2024, ${metrics.coldCount} districts showed Cold anomalies, ${metrics.heatCount} showed Heat anomalies, ${metrics.rainCount} experienced Heavy Rainfall, and ${metrics.normalCount} remained within the 1981–2023 Normal range.`
          : `Filtered across the 2024 evaluation year to isolate ${metrics.districtCount} districts experiencing ${seasonCfg.eventFilter} departures relative to the 1981–2023 baseline.`,
      cta: 'Explore India Map',
      target: 'explore',
    },
    {
      index: 1,
      label: 'Estimated Exposure',
      value: formatCompact(metrics.exposed),
      sub: 'estimated at-risk residents',
      explanation:
        'Exposure uses matched district population records (about 87.2% of districts). Unmatched districts have no population-based exposure estimate in the WinterAid data. These are modeled estimates, not confirmed casualties or displaced individuals.',
      cta: 'Inspect District Profiles',
      target: 'explore',
    },
    {
      index: 2,
      label: 'Resources Needed',
      value: formatCompact(metrics.required),
      sub: `${formatStandardNumber(metrics.required)} units`,
      explanation:
        'Combined unit requirement across hazard-matched relief items—including drinking water (litres), ORS packets, blankets, warm clothing sets, heating kits, emergency kits, tarpaulins, and rain protection. Exact resource units are separated below.',
      cta: 'Break Down Resources',
      target: 'resources',
    },
    {
      index: 3,
      label: 'Resources Allocated',
      value: formatCompact(metrics.allocated),
      sub: `${formatPercent(metrics.coveragePct)} weighted coverage`,
      explanation:
        scenario === 'original'
          ? 'Reflects the recorded WinterAid allocation data, including local allocations and redistributed quantities.'
          : 'Recalculates the same demand using district-level inventory once, without cross-district redistribution.',
      cta: 'Compare Scenarios',
      target: 'resources',
    },
    {
      index: 4,
      label: 'Remaining Shortage',
      value: formatCompact(metrics.unmet),
      sub: `${formatStandardNumber(metrics.unmet)} unmet`,
      explanation:
        'The gap between estimated 2024 requirements and recorded allocations. Use the hypothetical Impact Simulator to test how additional supply would shift district-level shortages.',
      cta: 'Try Impact Simulator',
      target: 'simulator',
    },
  ];

  const active = steps[selectedStep] || steps[0];

  return (
    <section className="max-w-7xl mx-auto px-5 md:px-8 py-14 md:py-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-medium tracking-wide text-[var(--season-muted)] mb-2">
            At a glance · {seasonCfg.label} ·{' '}
            {scenario === 'original' ? 'Recorded Backend Allocation' : 'Local-Only Inventory Simulation'}
          </p>
          <h2
            className="text-2xl md:text-3xl font-medium tracking-tight text-[var(--season-ink)]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            From climate signal to remaining need
          </h2>
        </div>
        <p className="text-sm text-[var(--season-muted)] max-w-md">
          Select any stage below to inspect how weather risk translates into estimated resource gaps.
        </p>
      </div>

      {/* Horizontal 5-step story chain */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 lg:gap-0 items-stretch bg-[var(--season-surface)] rounded-2xl border border-[var(--season-border)] p-2">
        {steps.map((step, i) => {
          const isSelected = selectedStep === i;
          return (
            <div key={step.label} className="relative flex items-stretch">
              <button
                type="button"
                onClick={() => setSelectedStep(i)}
                className={`w-full text-left p-4 md:p-5 rounded-xl transition-all duration-200 cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'bg-[var(--season-accent-soft)] text-[var(--season-ink)]'
                    : 'hover:bg-[var(--season-surface-alt)]/70 text-[var(--season-ink)]'
                }`}
                aria-pressed={isSelected}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-medium text-[var(--season-muted)]">
                    0{i + 1}. {step.label}
                  </span>
                </div>
                <div>
                  <div
                    className={`text-2xl md:text-[26px] font-medium tracking-tight tabular-nums ${
                      isSelected ? 'text-[var(--season-accent)]' : 'text-[var(--season-ink)]'
                    }`}
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {step.value}
                  </div>
                  <div className="text-xs text-[var(--season-muted)] mt-1 tabular-nums">
                    {step.sub}
                  </div>
                </div>
              </button>
              {i < steps.length - 1 && (
                <div
                  className="hidden lg:flex items-center justify-center w-5 -mx-2.5 z-10 pointer-events-none"
                  aria-hidden="true"
                >
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--season-muted)]/60" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Progressive disclosure note for active step */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${season}-${scenario}-${active.index}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-2 py-2 border-b border-[var(--season-border)]"
        >
          <p className="text-sm text-[var(--season-muted)] leading-relaxed max-w-3xl">
            <strong className="font-semibold text-[var(--season-ink)]">{active.label}:</strong>{' '}
            {active.explanation}
          </p>
          <button
            type="button"
            onClick={() => onJumpToSection(active.target)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--season-accent)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{active.cta}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
