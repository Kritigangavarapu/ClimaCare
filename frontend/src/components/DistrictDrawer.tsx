import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import {
  AllocationScenario,
  DistrictRecord,
  ResourceId,
} from '../types/climate';
import { getDistrictResource, getDistrictTotals } from '../data/climateData';
import {
  EVENT_COLORS,
  formatCompact,
  formatInteger,
  formatPercent,
  getResourcesForEvent,
} from '../data/seasons';
import { ResourceIllustration, WeatherEventIcon } from './Illustrations';

interface DistrictDrawerProps {
  district: DistrictRecord | null;
  scenario: AllocationScenario;
  onClose: () => void;
  onSimulateDistrict: (districtId: string, resourceId?: ResourceId) => void;
}

export function DistrictDrawer({
  district,
  scenario,
  onClose,
  onSimulateDistrict,
}: DistrictDrawerProps) {
  const [techOpen, setTechOpen] = useState(false);

  useEffect(() => {
    setTechOpen(false);
  }, [district?.id]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (district) {
      window.addEventListener('keydown', handleKey);
    }
    return () => window.removeEventListener('keydown', handleKey);
  }, [district, onClose]);

  return (
    <AnimatePresence>
      {district && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          {/* Slide-over panel */}
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={`${district.name} District Report`}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-xl bg-[var(--season-surface)] border-l border-[var(--season-border)] shadow-2xl overflow-y-auto flex flex-col"
          >
            {/* Header */}
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 px-6 py-5 bg-[var(--season-surface)]/95 backdrop-blur-md border-b border-[var(--season-border)]">
              <div>
                <p className="text-xs font-medium text-[var(--season-muted)] flex items-center gap-2 mb-1">
                  <span>{district.state}</span>
                  <span aria-hidden="true">·</span>
                  <span>{district.eventType}</span>
                  <span aria-hidden="true">·</span>
                  <span>Priority {district.priorityScore}/100</span>
                </p>
                <h2
                  className="text-2xl md:text-3xl font-medium tracking-tight text-[var(--season-ink)]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {district.name}
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-[var(--season-surface-alt)] text-[var(--season-ink)] transition-colors cursor-pointer shrink-0"
                aria-label="Close district report"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="px-6 py-6 space-y-8 flex-1">
              {(() => {
                const totals = getDistrictTotals(district, scenario);
                const eventResources = getResourcesForEvent(district.eventType);
                const evStyle = EVENT_COLORS[district.eventType];
                const isRain = district.eventType === 'Heavy Rainfall';

                return (
                  <>
                    {/* Quick Key Snapshot */}
                    <div className="grid grid-cols-3 gap-4 pb-6 border-b border-[var(--season-border)]">
                      <div>
                        <div className="text-xs text-[var(--season-muted)]">Est. Exposure</div>
                        <div
                          className="text-xl font-medium text-[var(--season-ink)] mt-1 tabular-nums"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {formatCompact(district.estimatedExposure)}
                        </div>
                        <div className="text-[11px] text-[var(--season-muted)]">
                          {district.exposureSharePct}% of pop.
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-[var(--season-muted)]">Remaining Unmet</div>
                        <div
                          className="text-xl font-medium text-[var(--season-ink)] mt-1 tabular-nums"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {formatCompact(totals.unmet)}
                        </div>
                        <div className="text-[11px] text-[var(--season-muted)]">modeled units</div>
                      </div>
                      <div>
                        <div className="text-xs text-[var(--season-muted)]">Coverage</div>
                        <div
                          className="text-xl font-medium text-[var(--season-accent)] mt-1 tabular-nums"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {formatPercent(totals.coveragePct)}
                        </div>
                        <div className="text-[11px] text-[var(--season-muted)]">
                          {scenario === 'original' ? 'Original' : 'Checked'}
                        </div>
                      </div>
                    </div>

                    {/* Q1: What weather conditions occurred? */}
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <h3 className="text-sm font-semibold text-[var(--season-ink)]">
                          1. What weather conditions occurred?
                        </h3>
                        <span
                          className="inline-flex items-center gap-1.5 text-xs font-medium"
                          style={{ color: evStyle.text }}
                        >
                          <WeatherEventIcon event={district.eventType} className="w-3.5 h-3.5" />
                          {district.peakMetricValue}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--season-muted)] leading-relaxed mb-4">
                        {district.peakMetricLabel}: <strong className="text-[var(--season-ink)]">{district.peakMetricValue}</strong> compared to{' '}
                        {district.baselineMetricValue} (anomaly z-score{' '}
                        <span className="font-mono text-xs tabular-nums">
                          {district.anomalyZScore > 0 ? '+' : ''}
                          {district.anomalyZScore.toFixed(2)}σ
                        </span>
                        ).
                      </p>

                      {/* Monthly Weather Timeline (2024 vs Baseline) */}
                      <div className="rounded-2xl bg-[var(--season-bg)] border border-[var(--season-border)] p-4">
                        <div className="flex items-center justify-between text-[11px] text-[var(--season-muted)] mb-2">
                          <span>
                            {isRain ? 'Monthly Rainfall (mm)' : 'Monthly Temperature (°C)'} · 2024 vs 1981–2023 Baseline
                          </span>
                        </div>
                        <div className="h-44 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            {isRain ? (
                              <BarChart data={district.monthlyWeather} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" vertical={false} />
                                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#5b6864' }} axisLine={false} tickLine={false} />
                                <YAxis tick={{ fontSize: 11, fill: '#5b6864' }} axisLine={false} tickLine={false} />
                                <Tooltip
                                  contentStyle={{
                                    borderRadius: 12,
                                    border: '1px solid #d7dfd9',
                                    fontSize: 12,
                                  }}
                                />
                                <Bar dataKey="rainBaseline" name="1981–2023 Normal (mm)" fill="#b9cbc6" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="rain2024" name="2024 Observed (mm)" fill={evStyle.fill} radius={[4, 4, 0, 0]} />
                              </BarChart>
                            ) : (
                              <AreaChart data={district.monthlyWeather} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" vertical={false} />
                                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#5b6864' }} axisLine={false} tickLine={false} />
                                <YAxis tick={{ fontSize: 11, fill: '#5b6864' }} axisLine={false} tickLine={false} />
                                <Tooltip
                                  contentStyle={{
                                    borderRadius: 12,
                                    border: '1px solid #d7dfd9',
                                    fontSize: 12,
                                  }}
                                />
                                <Area
                                  type="monotone"
                                  dataKey="tempBaseline"
                                  name="1981–2023 Normal (°C)"
                                  stroke="#8b9c97"
                                  fill="#d5dfdc"
                                  fillOpacity={0.35}
                                  strokeWidth={1.6}
                                  strokeDasharray="4 4"
                                />
                                <Area
                                  type="monotone"
                                  dataKey="temp2024"
                                  name="2024 Observed (°C)"
                                  stroke={evStyle.fill}
                                  fill={evStyle.fill}
                                  fillOpacity={0.18}
                                  strokeWidth={2.2}
                                />
                              </AreaChart>
                            )}
                          </ResponsiveContainer>
                        </div>
                        <p className="text-[11px] text-[var(--season-muted)] mt-2">
                          Monthly chart shows weather anomalies only; resource allocation is computed at the annual 2024 level, not monthly.
                        </p>
                      </div>
                    </div>

                    {/* Q2: Why was this district prioritised? */}
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--season-ink)] mb-1.5">
                        2. Why was this district prioritised?
                      </h3>
                      <p className="text-sm text-[var(--season-muted)] leading-relaxed">
                        {district.whyPrioritised}
                      </p>
                    </div>

                    {/* Q3: How many people were estimated to be at risk? */}
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--season-ink)] mb-1.5">
                        3. How many people were estimated to be at risk?
                      </h3>
                      <p className="text-sm text-[var(--season-muted)] leading-relaxed">
                        {district.populationMatched ? (
                          <>
                            An estimated <strong className="text-[var(--season-ink)] tabular-nums">{formatInteger(district.estimatedExposure)}</strong> residents
                            (out of {formatInteger(district.population)} district population) fall within the modeled exposure share.
                          </>
                        ) : (
                          <>No matched district population is available, so the backend reports no population-based exposure estimate.</>
                        )}{' '}
                        <strong className="text-[var(--season-ink)]">{district.populationSource}</strong> — not a confirmed count of affected individuals.
                      </p>
                    </div>

                    {/* Q4, Q5, Q6: Required, Allocated & Still Needed */}
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--season-ink)] mb-3">
                        4–6. Resources required, allocated, and still needed
                      </h3>

                      {eventResources.length === 0 ? (
                        <div className="p-4 rounded-2xl bg-[var(--season-bg)] border border-[var(--season-border)] text-sm text-[var(--season-muted)]">
                          This district remained within the 1981–2023 Normal weather range in 2024, so no emergency seasonal supply allocation was triggered.
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {eventResources.map((def) => {
                            const alloc = getDistrictResource(district, def.id, scenario);
                            const localPct = alloc.required > 0 ? (alloc.allocatedLocal / alloc.required) * 100 : 0;
                            const redistPct = alloc.required > 0 ? (alloc.redistributed / alloc.required) * 100 : 0;
                            return (
                              <div
                                key={def.id}
                                className="p-4 rounded-2xl bg-[var(--season-bg)] border border-[var(--season-border)]"
                              >
                                <div className="flex items-start gap-3.5">
                                  <ResourceIllustration
                                    resourceId={def.id}
                                    fillRatio={alloc.coveragePct / 100}
                                    className="w-12 h-12 shrink-0"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-baseline justify-between gap-2">
                                      <div className="font-semibold text-sm text-[var(--season-ink)]">
                                        {def.name}
                                      </div>
                                      <div className="text-xs font-mono text-[var(--season-accent)] tabular-nums">
                                        {formatPercent(alloc.coveragePct)} covered
                                      </div>
                                    </div>

                                    {/* Stacked allocation bar */}
                                    <div className="mt-2.5 h-2 w-full rounded-full bg-[var(--season-border)]/70 overflow-hidden flex">
                                      <div
                                        className="h-full bg-[var(--season-accent)]"
                                        style={{ width: `${Math.max(alloc.allocatedLocal > 0 ? 1.5 : 0, localPct)}%` }}
                                      />
                                      <div
                                        className="h-full bg-[var(--season-warm-highlight)]"
                                        style={{ width: `${Math.max(alloc.redistributed > 0 ? 1 : 0, redistPct)}%` }}
                                      />
                                    </div>

                                    <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] tabular-nums">
                                      <div>
                                        <span className="text-[var(--season-muted)] block">Required</span>
                                        <span className="font-semibold text-[var(--season-ink)]">
                                          {formatCompact(alloc.required)} {def.unit}
                                        </span>
                                      </div>
                                      <div>
                                        <span className="text-[var(--season-muted)] block">Local</span>
                                        <span className="font-medium text-[var(--season-ink)]">
                                          {formatCompact(alloc.allocatedLocal)}
                                        </span>
                                      </div>
                                      <div>
                                        <span className="text-[var(--season-muted)] block">Redistributed</span>
                                        <span className="font-medium text-[var(--season-ink)]">
                                          {formatCompact(alloc.redistributed)}
                                        </span>
                                      </div>
                                      <div>
                                        <span className="text-[var(--season-muted)] block">Still Needed</span>
                                        <span className="font-semibold text-[#9a3412]">
                                          {formatCompact(alloc.unmet)}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Expandable Technical Details */}
                    <div className="border-t border-[var(--season-border)] pt-4">
                      <button
                        type="button"
                        onClick={() => setTechOpen((p) => !p)}
                        className="w-full flex items-center justify-between py-2 text-sm font-medium text-[var(--season-ink)] hover:text-[var(--season-accent)] transition-colors cursor-pointer"
                        aria-expanded={techOpen}
                      >
                        <span>Technical details & provenance</span>
                        <ChevronDown
                          className={`w-4 h-4 transition-transform duration-200 ${techOpen ? 'rotate-180' : ''}`}
                        />
                      </button>
                      <AnimatePresence>
                        {techOpen && (
                          <motion.dl
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden mt-2 grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs bg-[var(--season-bg)] p-4 rounded-xl border border-[var(--season-border)] tabular-nums"
                          >
                            <div>
                              <dt className="text-[var(--season-muted)]">District Code (dt_code)</dt>
                              <dd className="font-mono text-[var(--season-ink)] mt-0.5">{district.dtCode || 'Not mapped'}</dd>
                            </div>
                            <div>
                              <dt className="text-[var(--season-muted)]">State Code (st_code)</dt>
                              <dd className="font-mono text-[var(--season-ink)] mt-0.5">{district.stCode || 'Not mapped'}</dd>
                            </div>
                            <div>
                              <dt className="text-[var(--season-muted)]">Population Matching</dt>
                              <dd className="text-[var(--season-ink)] mt-0.5">
                                {district.populationMatched ? 'Matched Census population' : 'Population not matched'}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[var(--season-muted)]">Anomaly Z-Score</dt>
                              <dd className="font-mono text-[var(--season-ink)] mt-0.5">
                                {district.anomalyZScore > 0 ? '+' : ''}
                                {district.anomalyZScore.toFixed(2)}σ
                              </dd>
                            </div>
                            <div className="col-span-2 pt-2 border-t border-[var(--season-border)]/70">
                              <dt className="text-[var(--season-muted)]">Scenario Comparison (Total Units)</dt>
                              <dd className="text-[var(--season-ink)] mt-1 flex flex-wrap justify-between gap-2 font-mono text-[11px]">
                                <span>
                                  Original: {formatInteger(district.originalTotals.allocated)} /{' '}
                                  {formatInteger(district.originalTotals.required)} (
                                  {formatPercent(district.originalTotals.coveragePct)})
                                </span>
                                <span>
                                  Checked: {formatInteger(district.inventoryCheckedTotals.allocated)} (
                                  {formatPercent(district.inventoryCheckedTotals.coveragePct)})
                                </span>
                              </dd>
                            </div>
                          </motion.dl>
                        )}
                      </AnimatePresence>
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Footer Action */}
            {district.eventType !== 'Normal' && (
              <div className="sticky bottom-0 px-6 py-4 bg-[var(--season-surface)]/95 backdrop-blur-md border-t border-[var(--season-border)]">
                <button
                  type="button"
                  onClick={() => {
                    const firstRes = getResourcesForEvent(district.eventType)[0]?.id;
                    onSimulateDistrict(district.id, firstRes);
                    onClose();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full text-sm font-semibold bg-[var(--season-accent)] text-[var(--season-accent-ink)] hover:bg-[var(--season-accent-hover)] transition-colors cursor-pointer"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>Simulate additional supply for {district.name}</span>
                </button>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
