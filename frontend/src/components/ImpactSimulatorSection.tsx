import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import {
  AllocationScenario,
  DistrictRecord,
  ResourceId,
} from '../types/climate';
import { getDistrictResource } from '../data/climateData';
import {
  formatCompact,
  formatPercent,
  formatStandardNumber,
  getResourcesForEvent,
  RESOURCE_MAP,
} from '../data/seasons';
import { ResourceIllustration } from './Illustrations';

interface ImpactSimulatorSectionProps {
  districts: DistrictRecord[];
  scenario: AllocationScenario;
  initialDistrictId?: string | null;
  initialResourceId?: ResourceId | null;
}

export function ImpactSimulatorSection({
  districts,
  scenario,
  initialDistrictId,
  initialResourceId,
}: ImpactSimulatorSectionProps) {
  // Default to a high-priority district with active demand
  const eligibleDistricts = useMemo(
    () =>
      districts
        .filter((d) => d.eventType !== 'Normal')
        .sort((a, b) => b.priorityScore - a.priorityScore),
    [districts]
  );

  const [selectedDistrictId, setSelectedDistrictId] = useState<string>(
    initialDistrictId || eligibleDistricts[0]?.id || districts[0]?.id || ''
  );

  const district = useMemo(
    () => eligibleDistricts.find((d) => d.id === selectedDistrictId) || eligibleDistricts[0],
    [eligibleDistricts, selectedDistrictId]
  );

  const availableResources = useMemo(
    () => (district ? getResourcesForEvent(district.eventType) : []),
    [district]
  );

  const [selectedResourceId, setSelectedResourceId] = useState<ResourceId>(
    initialResourceId || availableResources[0]?.id || 'drinking_water'
  );

  const [additionalSupply, setAdditionalSupply] = useState<number>(0);

  // Sync incoming selection from District Drawer CTA
  useEffect(() => {
    if (initialDistrictId && eligibleDistricts.some((d) => d.id === initialDistrictId)) {
      setSelectedDistrictId(initialDistrictId);
      setAdditionalSupply(0);
    }
  }, [initialDistrictId, eligibleDistricts]);

  useEffect(() => {
    if (initialResourceId && availableResources.some((r) => r.id === initialResourceId)) {
      setSelectedResourceId(initialResourceId);
    } else if (availableResources.length > 0 && !availableResources.some((r) => r.id === selectedResourceId)) {
      setSelectedResourceId(availableResources[0].id);
    }
  }, [initialResourceId, availableResources, selectedResourceId]);

  if (!district) return null;

  const resourceDef = RESOURCE_MAP[selectedResourceId] || availableResources[0];
  const baseAlloc = getDistrictResource(district, resourceDef.id, scenario);

  const maxSlider = Math.max(100, baseAlloc.unmet);
  const clampedAdd = Math.max(0, Math.min(maxSlider, additionalSupply));

  const afterAvailable = baseAlloc.allocatedTotal + clampedAdd;
  const afterUnmet = Math.max(0, baseAlloc.required - afterAvailable);
  const beforeCoverage = baseAlloc.coveragePct;
  const afterCoverage = baseAlloc.required > 0 ? Math.min(100, (afterAvailable / baseAlloc.required) * 100) : 0;
  const coverageGain = Math.max(0, afterCoverage - beforeCoverage);

  const presetSteps = [
    { label: '+10% of gap', value: Math.round(baseAlloc.unmet * 0.1) },
    { label: '+25% of gap', value: Math.round(baseAlloc.unmet * 0.25) },
    { label: '+50% of gap', value: Math.round(baseAlloc.unmet * 0.5) },
    { label: 'Close full gap', value: baseAlloc.unmet },
  ];

  return (
    <section
      id="simulator"
      className="max-w-7xl mx-auto px-5 md:px-8 py-16 md:py-24 border-t border-[var(--season-border)]"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-10">
        <div>
          <p className="text-xs font-medium tracking-wide text-[var(--season-muted)] mb-2">
            Impact Simulator · Hypothetical Scenario
          </p>
          <h2
            className="text-3xl md:text-4xl font-medium tracking-tight text-[var(--season-ink)]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            What if we could help?
          </h2>
          <p className="text-sm text-[var(--season-muted)] mt-2 max-w-2xl">
            Explore how hypothetical additional supplies would alter a district’s coverage and remaining
            shortage. This is an analytical sandbox only — it does not process donations or represent actual deliveries.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAdditionalSupply(0)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[var(--season-surface)] border border-[var(--season-border)] text-xs font-semibold text-[var(--season-ink)] hover:bg-[var(--season-surface-alt)] transition-colors self-start lg:self-auto cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Simulation</span>
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Controls Column */}
        <div className="lg:col-span-5 p-6 md:p-7 rounded-3xl bg-[var(--season-surface)] border border-[var(--season-border)] flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div>
              <label htmlFor="sim-district" className="block text-xs font-semibold text-[var(--season-ink)] mb-2">
                Select district ({eligibleDistricts.length} with active anomalies)
              </label>
              <select
                id="sim-district"
                value={district.id}
                onChange={(e) => {
                  setSelectedDistrictId(e.target.value);
                  setAdditionalSupply(0);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--season-bg)] border border-[var(--season-border)] text-sm text-[var(--season-ink)] cursor-pointer"
              >
                {eligibleDistricts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}, {d.state} — {d.eventType} (Score {d.priorityScore})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[var(--season-ink)] mb-2">
                Choose resource ({district.eventType} allocation)
              </span>
              <div className="grid grid-cols-1 gap-2">
                {availableResources.map((r) => {
                  const active = r.id === resourceDef.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setSelectedResourceId(r.id);
                        setAdditionalSupply(0);
                      }}
                      className={`px-4 py-3 rounded-xl text-left text-sm font-medium border transition-colors flex items-center justify-between cursor-pointer ${
                        active
                          ? 'bg-[var(--season-accent-soft)] border-[var(--season-accent)] text-[var(--season-ink)]'
                          : 'bg-[var(--season-bg)] border-[var(--season-border)] text-[var(--season-muted)] hover:text-[var(--season-ink)]'
                      }`}
                    >
                      <span>{r.name}</span>
                      <span className="text-xs font-mono opacity-80">{r.unit}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Slider + Exact Numeric Input */}
            <div className="pt-2">
              <div className="flex items-center justify-between gap-3 mb-2">
                <label htmlFor="sim-supply-input" className="text-xs font-semibold text-[var(--season-ink)]">
                  Additional hypothetical {resourceDef.name.toLowerCase()} ({resourceDef.unit})
                </label>
              </div>
              <input
                type="range"
                aria-label={`Additional hypothetical ${resourceDef.name}`}
                min={0}
                max={maxSlider}
                step={Math.max(1, Math.round(maxSlider / 200))}
                value={clampedAdd}
                onChange={(e) => setAdditionalSupply(Number(e.target.value))}
                className="season-slider mb-3"
              />
              <div className="flex items-center gap-3">
                <input
                  id="sim-supply-input"
                  type="number"
                  min={0}
                  max={maxSlider}
                  value={clampedAdd}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (!Number.isNaN(val)) setAdditionalSupply(Math.max(0, Math.min(maxSlider, val)));
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--season-bg)] border border-[var(--season-border)] text-sm font-mono tabular-nums text-[var(--season-ink)]"
                />
                <span className="text-xs text-[var(--season-muted)] shrink-0">{resourceDef.unit}</span>
              </div>

              {/* Quick preset steps */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
                {presetSteps.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setAdditionalSupply(p.value)}
                    className="px-2.5 py-2 rounded-lg text-[11px] font-medium bg-[var(--season-surface-alt)] text-[var(--season-ink)] hover:bg-[var(--season-accent-soft)] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[var(--season-muted)] pt-4 border-t border-[var(--season-border)] leading-relaxed">
            Hypothetical Simulation only. Adjusted values never overwrite the underlying{' '}
            {scenario === 'original' ? 'recorded backend' : 'local-only simulation'} data.
          </p>
        </div>

        {/* Animated Before / After Comparison Canvas */}
        <div className="lg:col-span-7 p-6 md:p-8 rounded-3xl bg-[var(--season-surface)] border border-[var(--season-border)] flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[var(--season-border)]">
              <ResourceIllustration
                resourceId={resourceDef.id}
                fillRatio={beforeCoverage / 100}
                secondaryFillRatio={coverageGain / 100}
                className="w-24 h-24 shrink-0"
              />
              <div>
                <p className="text-xs font-medium text-[var(--season-muted)]">
                  {district.name}, {district.state} · {district.eventType}
                </p>
                <h3
                  className="text-2xl md:text-3xl font-medium text-[var(--season-ink)] mt-1"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {formatPercent(afterCoverage)} modeled coverage
                </h3>
                <p className="text-sm text-[var(--season-muted)] mt-1 tabular-nums">
                  {clampedAdd > 0
                    ? `Up from ${formatPercent(beforeCoverage)} (+${formatPercent(coverageGain)} simulated gain) with +${formatStandardNumber(clampedAdd)} ${resourceDef.unit}.`
                    : `Move the slider to explore how added ${resourceDef.name.toLowerCase()} reduces the remaining gap.`}
                </p>
              </div>
            </div>

            {/* Dual Animated Progress Comparison */}
            <div className="py-7 space-y-6">
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-medium text-[var(--season-muted)]">Before (Baseline {scenario === 'original' ? 'Original' : 'Checked'})</span>
                  <span className="font-mono text-[var(--season-ink)] tabular-nums">{formatPercent(beforeCoverage)}</span>
                </div>
                <div className="h-3.5 w-full rounded-full bg-[var(--season-surface-alt)] overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-[var(--season-muted)]/60"
                    initial={false}
                    animate={{ width: `${Math.max(beforeCoverage > 0 ? 0.8 : 0, Math.min(100, beforeCoverage))}%` }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-semibold text-[var(--season-ink)]">After (Hypothetical Supply Added)</span>
                  <span className="font-mono font-semibold text-[var(--season-accent)] tabular-nums">{formatPercent(afterCoverage)}</span>
                </div>
                <div className="h-3.5 w-full rounded-full bg-[var(--season-surface-alt)] overflow-hidden flex">
                  <motion.div
                    className="h-full bg-[var(--season-accent)]"
                    initial={false}
                    animate={{ width: `${Math.max(beforeCoverage > 0 ? 0.8 : 0, Math.min(100, beforeCoverage))}%` }}
                    transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  />
                  <motion.div
                    className="h-full bg-[#2ea37c]"
                    initial={false}
                    animate={{ width: `${Math.min(100 - Math.min(100, beforeCoverage), coverageGain)}%` }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Before / After Numeric Ledger */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-[var(--season-border)] tabular-nums">
            <div className="p-4 rounded-2xl bg-[var(--season-bg)] border border-[var(--season-border)]/70">
              <div className="text-xs text-[var(--season-muted)]">Available Supplies</div>
              <div className="text-xl font-semibold text-[var(--season-ink)] mt-1">
                {formatCompact(afterAvailable)}
              </div>
              <div className="text-[11px] text-[var(--season-muted)] mt-1">
                Was {formatCompact(baseAlloc.allocatedTotal)} {resourceDef.unit}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--season-bg)] border border-[var(--season-border)]/70">
              <div className="text-xs text-[var(--season-muted)]">Remaining Shortage</div>
              <div className="text-xl font-semibold text-[#9a3412] mt-1">
                {formatCompact(afterUnmet)}
              </div>
              <div className="text-[11px] text-[var(--season-muted)] mt-1">
                Was {formatCompact(baseAlloc.unmet)} {resourceDef.unit}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--season-bg)] border border-[var(--season-border)]/70">
              <div className="text-xs text-[var(--season-muted)]">Resource Coverage</div>
              <div className="text-xl font-semibold text-[var(--season-accent)] mt-1">
                {formatPercent(afterCoverage)}
              </div>
              <div className="text-[11px] text-[var(--season-muted)] mt-1">
                Was {formatPercent(beforeCoverage)} baseline
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
