import React, { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDownRight, Compass } from 'lucide-react';
import { ORIGINAL_BACKEND_TOTALS, SEASON_CONFIGS, SEASON_ORDER } from '../data/seasons';
import { SeasonId } from '../types/climate';
import { SeasonIcon } from './Illustrations';

interface HeroSectionProps {
  season: SeasonId;
  onSeasonChange: (season: SeasonId) => void;
  onExploreMap: () => void;
  onSeeHowItWorks: () => void;
  seasonDistrictCount: number;
}

function WeatherAtmosphere({ season }: { season: SeasonId }) {
  const snowFlakes = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        id: i,
        left: `${(i * 4.3 + (i % 5) * 1.4) % 98}%`,
        size: 2.5 + (i % 3) * 1.5,
        duration: `${7 + (i % 5) * 1.9}s`,
        delay: `-${(i * 1.1) % 8}s`,
      })),
    []
  );

  const rainDrops = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: `${(i * 3.6 + 2) % 98}%`,
        height: 22 + (i % 3) * 12,
        duration: `${1.25 + (i % 4) * 0.25}s`,
        delay: `-${(i * 0.4) % 2}s`,
      })),
    []
  );

  if (season === 'winter') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {snowFlakes.map((f) => (
          <span
            key={f.id}
            className="animate-snow absolute -top-6 rounded-full bg-white/80"
            style={{
              left: f.left,
              width: `${f.size}px`,
              height: `${f.size}px`,
              animationDuration: f.duration,
              animationDelay: f.delay,
            }}
          />
        ))}
      </div>
    );
  }

  if (season === 'monsoon') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {rainDrops.map((r) => (
          <span
            key={r.id}
            className="animate-rain absolute -top-10 w-[1.2px] rounded-full bg-gradient-to-b from-transparent via-teal-50/75 to-teal-100/20"
            style={{
              left: r.left,
              height: `${r.height}px`,
              animationDuration: r.duration,
              animationDelay: r.delay,
            }}
          />
        ))}
      </div>
    );
  }

  if (season === 'summer') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="animate-shimmer absolute -bottom-12 left-0 right-0 h-56"
          style={{
            background:
              'radial-gradient(ellipse 70% 55% at 72% 45%, rgba(255, 224, 166, 0.42), rgba(244, 178, 92, 0.14) 55%, transparent 78%)',
          }}
        />
      </div>
    );
  }

  return null;
}

export function HeroSection({
  season,
  onSeasonChange,
  onExploreMap,
  onSeeHowItWorks,
  seasonDistrictCount,
}: HeroSectionProps) {
  const config = SEASON_CONFIGS[season];
  const isLightText = config.heroTextTone === 'light';

  return (
    <section id="overview" className="relative w-full overflow-hidden">
      {/* Full-width illustrated landscape stage */}
      <div className="relative min-h-[600px] lg:min-h-[680px] flex flex-col justify-between">
        {/* Crossfading panoramic artwork */}
        <div className="absolute inset-0 bg-[var(--season-surface-alt)]">
          <AnimatePresence mode="sync">
            <motion.img
              key={season}
              src={config.heroImage}
              alt={config.heroAlt}
              referrerPolicy="no-referrer"
              initial={{ opacity: 0, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
          </AnimatePresence>

          {/* Subtle dynamic weather layer */}
          <WeatherAtmosphere season={season} />

          {/* Measured directional scrim ensuring WCAG AA legibility across all 4 seasons */}
          <div
            className="absolute inset-0 transition-opacity duration-500"
            style={{
              background: isLightText
                ? 'linear-gradient(100deg, rgba(11, 21, 36, 0.84) 0%, rgba(16, 30, 50, 0.56) 46%, rgba(16, 30, 50, 0.12) 100%)'
                : 'linear-gradient(100deg, rgba(249, 248, 244, 0.90) 0%, rgba(249, 248, 244, 0.68) 44%, rgba(249, 248, 244, 0.08) 100%)',
            }}
          />
          <div
            className="absolute inset-x-0 bottom-0 h-28"
            style={{
              background: `linear-gradient(to top, var(--season-bg) 0%, transparent 100%)`,
            }}
          />
        </div>

        {/* Hero Typography & Actions */}
        <div className="relative z-10 max-w-7xl w-full mx-auto px-5 md:px-8 pt-16 md:pt-20 pb-10 flex-1 flex flex-col justify-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-2xl"
          >
            {/* Unboxed editorial metadata line */}
            <p
              className={`text-xs md:text-sm font-medium tracking-wide mb-5 flex items-center gap-2 ${
                isLightText ? 'text-blue-100/90' : 'text-[var(--season-muted)]'
              }`}
            >
              <span>India Climate Relief Atlas</span>
              <span aria-hidden="true">·</span>
              <span>{config.label}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{seasonDistrictCount} Districts</span>
            </p>

            {/* Primary Display Heading */}
            <h1
              className={`text-[clamp(2.6rem,5.2vw,4.5rem)] font-medium leading-[1.03] tracking-[-0.02em] ${
                isLightText ? 'text-white' : 'text-[var(--season-ink)]'
              }`}
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Every Season.
              <br />
              Every Condition.
              <br />
              Every You.
            </h1>

            <p
              className={`mt-6 text-base md:text-lg leading-relaxed max-w-xl ${
                isLightText ? 'text-slate-100/90' : 'text-[var(--season-ink)]/80'
              }`}
            >
              Discover where weather creates the greatest need and how available resources can help
              communities across India.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onExploreMap}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold bg-[var(--season-accent)] text-[var(--season-accent-ink)] hover:bg-[var(--season-accent-hover)] transition-colors shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Compass className="w-4 h-4" />
                <span>Explore India</span>
              </button>

              <button
                type="button"
                onClick={onSeeHowItWorks}
                className={`inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer backdrop-blur-md ${
                  isLightText
                    ? 'bg-white/15 text-white hover:bg-white/25 border border-white/25'
                    : 'bg-white/75 text-[var(--season-ink)] hover:bg-white border border-[var(--season-border)]'
                }`}
              >
                <span>See How It Works</span>
                <ArrowDownRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        </div>

        {/* Interactive Seasonal Selector Dock */}
        <div className="relative z-10 max-w-7xl w-full mx-auto px-5 md:px-8 pb-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div
              role="tablist"
              aria-label="Select seasonal climate view"
              className="inline-flex items-center gap-1 p-1.5 rounded-2xl backdrop-blur-md bg-white/80 border border-white/70 shadow-sm overflow-x-auto no-scrollbar max-w-full"
            >
              {SEASON_ORDER.map((id) => {
                const s = SEASON_CONFIGS[id];
                const isActive = season === id;
                return (
                  <button
                    key={id}
                    role="tab"
                    type="button"
                    aria-selected={isActive}
                    onClick={() => onSeasonChange(id)}
                    className={`relative px-4 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'text-white'
                        : 'text-[#1c2826] hover:bg-black/5'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="season-active-pill"
                        className="absolute inset-0 rounded-xl shadow-sm"
                        style={{ backgroundColor: s.accentHex }}
                        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      />
                    )}
                    <SeasonIcon season={id} className="w-4 h-4 relative z-10" />
                    <span className="relative z-10">{s.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Quiet Seasonal Context Caption */}
            <p
              className="text-xs md:text-sm text-[var(--season-muted)] backdrop-blur-sm bg-[var(--season-bg)]/75 px-3.5 py-2 rounded-xl border border-[var(--season-border)]/70 max-w-md"
            >
              <strong className="font-semibold text-[var(--season-ink)]">{config.label}:</strong>{' '}
              {config.weatherSummary}
            </p>
          </div>
        </div>
      </div>

      {/* Clean unboxed editorial baseline strip */}
      <div className="border-y border-[var(--season-border)] bg-[var(--season-surface)]/80">
        <div className="max-w-7xl mx-auto px-5 md:px-8 py-3.5 flex flex-wrap items-center justify-between gap-y-2 gap-x-6 text-xs text-[var(--season-muted)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              Baseline: <strong className="font-medium text-[var(--season-ink)] tabular-nums">{ORIGINAL_BACKEND_TOTALS.baselinePeriod}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Evaluation: <strong className="font-medium text-[var(--season-ink)] tabular-nums">{ORIGINAL_BACKEND_TOTALS.evaluationYear}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Assessed: <strong className="font-medium text-[var(--season-ink)] tabular-nums">{ORIGINAL_BACKEND_TOTALS.districtsAssessed} districts</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Population matched: <strong className="font-medium text-[var(--season-ink)] tabular-nums">~{ORIGINAL_BACKEND_TOTALS.populationMatchedPct}%</strong>
            </span>
          </div>
          <span className="text-[var(--season-muted)]">
            Synthetic resource inventory · Modeled district reference
          </span>
        </div>
      </div>
    </section>
  );
}
