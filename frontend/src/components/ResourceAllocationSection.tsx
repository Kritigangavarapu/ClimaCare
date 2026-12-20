import React, { useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, RotateCcw, Upload } from 'lucide-react';
import {
  AllocationScenario,
  DistrictRecord,
  ResourceId,
  SeasonId,
  WeatherEventType,
} from '../types/climate';
import {
  aggregateResources,
  computeSummaryMetrics,
  STATES_LIST,
} from '../data/climateData';
import {
  EVENT_COLORS,
  formatCompact,
  formatPercent,
  formatStandardNumber,
  ORIGINAL_BACKEND_TOTALS,
  RESOURCE_DEFINITIONS,
} from '../data/seasons';
import { exportDistrictsToCsv } from '../utils/csvHelpers';
import { ResourceIllustration } from './Illustrations';

interface ResourceAllocationSectionProps {
  districts: DistrictRecord[];
  season: SeasonId;
  scenario: AllocationScenario;
  onScenarioChange: (scenario: AllocationScenario) => void;
  onImportCsv: (file: File) => Promise<void>;
  csvNotice: { type: 'success' | 'error'; message: string } | null;
  hasCustomCsv: boolean;
  onResetCsv: () => void;
  onOpenDistrict: (district: DistrictRecord) => void;
}

export function ResourceAllocationSection({
  districts,
  season,
  scenario,
  onScenarioChange,
  onImportCsv,
  csvNotice,
  hasCustomCsv,
  onResetCsv,
}: ResourceAllocationSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [stateFilter, setStateFilter] = useState<string>('all');
  const [districtFilter, setDistrictFilter] = useState<string>('all');
  const [resourceFilter, setResourceFilter] = useState<ResourceId | 'all'>('all');
  const [eventFilter, setEventFilter] = useState<WeatherEventType | 'all'>('all');

  // Effective event filter combines explicit user dropdown and active seasonal tab
  const effectiveEventFilter: WeatherEventType | 'all' =
    eventFilter !== 'all'
      ? eventFilter
      : season === 'winter'
      ? 'Cold'
      : season === 'summer'
      ? 'Heat'
      : season === 'monsoon'
      ? 'Heavy Rainfall'
      : 'all';

  const availableDistrictsInState = useMemo(() => {
    return districts
      .filter((d) => (stateFilter === 'all' ? true : d.state === stateFilter))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [districts, stateFilter]);

  const filteredDistricts = useMemo(() => {
    return districts.filter((d) => {
      if (stateFilter !== 'all' && d.state !== stateFilter) return false;
      if (districtFilter !== 'all' && d.id !== districtFilter) return false;
      if (effectiveEventFilter !== 'all' && d.eventType !== effectiveEventFilter) return false;
      return true;
    });
  }, [districts, stateFilter, districtFilter, effectiveEventFilter]);

  const summary = useMemo(
    () => computeSummaryMetrics(filteredDistricts, scenario),
    [filteredDistricts, scenario]
  );

  const resourceSummaries = useMemo(() => {
    const all = aggregateResources(filteredDistricts, scenario, resourceFilter);
    if (effectiveEventFilter === 'all') return all;
    return all.filter((r) => r.eventType === effectiveEventFilter);
  }, [filteredDistricts, scenario, resourceFilter, effectiveEventFilter]);

  const isFiltered =
    stateFilter !== 'all' ||
    districtFilter !== 'all' ||
    resourceFilter !== 'all' ||
    eventFilter !== 'all';

  const resetFilters = () => {
    setStateFilter('all');
    setDistrictFilter('all');
    setResourceFilter('all');
    setEventFilter('all');
  };

  // Plain-language insight dynamically generated from actual filtered data
  const insightText = useMemo(() => {
    if (filteredDistricts.length === 0) {
      return 'No districts match this exact filter combination. Clear one or more filters to view resource allocations.';
    }
    const sortedByGap = [...resourceSummaries].filter((r) => r.required > 0).sort((a, b) => b.unmet - a.unmet);
    const sortedByCov = [...resourceSummaries].filter((r) => r.required > 0).sort((a, b) => b.coveragePct - a.coveragePct);
    const topGap = sortedByGap[0];
    const bestCov = sortedByCov[0];
    const scope =
      districtFilter !== 'all'
        ? filteredDistricts[0].name
        : stateFilter !== 'all'
        ? stateFilter
        : `${filteredDistricts.length} evaluated districts`;

    if (!topGap) {
      return `${scope} recorded Normal weather conditions during 2024 with no emergency resource demand triggered.`;
    }
    const redistShare = summary.allocated > 0 ? Math.round((summary.redistributed / summary.allocated) * 100) : 0;
    return `Across ${scope}, ${topGap.name} represents the largest unmet gap (${formatStandardNumber(
      topGap.unmet
    )} ${topGap.unit}). ${
      bestCov ? `${bestCov.name} achieves the highest modeled coverage at ${formatPercent(bestCov.coveragePct)}. ` : ''
    }${redistShare}% of all allocated units rely on inter-district redistribution rather than local stock.`;
  }, [filteredDistricts, resourceSummaries, stateFilter, districtFilter, summary]);

  const chartData = useMemo(
    () =>
      resourceSummaries
        .filter((r) => r.required > 0)
        .map((r) => ({
          name: r.name,
          coveragePct: Number(r.coveragePct.toFixed(2)),
          required: r.required,
          allocated: r.allocated,
          unmet: r.unmet,
          unit: r.unit,
          color: EVENT_COLORS[r.eventType].fill,
        })),
    [resourceSummaries]
  );

  return (
    <section id="resources" className="max-w-7xl mx-auto px-5 md:px-8 py-16 md:py-24 border-t border-[var(--season-border)]">
      {/* Section Header + Dual Scenario Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
        <div>
          <p className="text-xs font-medium tracking-wide text-[var(--season-muted)] mb-2">
            Resource Allocation · Core Planning View
          </p>
          <h2
            className="text-3xl md:text-4xl font-medium tracking-tight text-[var(--season-ink)]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Available stock vs. real need
          </h2>
          <p className="text-sm text-[var(--season-muted)] mt-2 max-w-2xl">
            Every supply category tracks its specific unit, local inventory, redistributed units,
            and remaining unmet gap. Recorded backend allocations and the local-only inventory simulation remain separate.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Scenario Switcher */}
          <div
            role="group"
            aria-label="Allocation scenario"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--season-surface-alt)]"
          >
            <button
              type="button"
              onClick={() => onScenarioChange('original')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                scenario === 'original'
                  ? 'bg-[var(--season-surface)] text-[var(--season-ink)] shadow-sm'
                  : 'text-[var(--season-muted)] hover:text-[var(--season-ink)]'
              }`}
            >
              Recorded Backend
            </button>
            <button
              type="button"
              onClick={() => onScenarioChange('inventory_checked')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                scenario === 'inventory_checked'
                  ? 'bg-[var(--season-surface)] text-[var(--season-ink)] shadow-sm'
                  : 'text-[var(--season-muted)] hover:text-[var(--season-ink)]'
              }`}
            >
              Local-Only Simulation
            </button>
          </div>
        </div>
      </div>

      {/* Exact National Reference Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 p-6 md:p-7 rounded-3xl bg-[var(--season-surface)] border border-[var(--season-border)] mb-6">
        <div>
          <div className="text-xs text-[var(--season-muted)]">Required Quantity</div>
          <div
            className="text-2xl md:text-3xl font-medium text-[var(--season-ink)] mt-1 tabular-nums"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {formatStandardNumber(summary.required)}
          </div>
          <div className="text-[11px] text-[var(--season-muted)] mt-1 tabular-nums">
            {scenario === 'original' && !isFiltered && season === 'all' && !hasCustomCsv
              ? 'Exact backend baseline'
              : `Filtered · ${filteredDistricts.length} districts`}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--season-muted)]">Allocated Supply</div>
          <div
            className="text-2xl md:text-3xl font-medium text-[var(--season-accent)] mt-1 tabular-nums"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {formatStandardNumber(summary.allocated)}
          </div>
          <div className="text-[11px] text-[var(--season-muted)] mt-1 tabular-nums">
            Local {formatCompact(summary.allocatedLocal)} · Redist. {formatCompact(summary.redistributed)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--season-muted)]">Remaining Unmet Need</div>
          <div
            className="text-2xl md:text-3xl font-medium text-[#9a3412] mt-1 tabular-nums"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {formatStandardNumber(summary.unmet)}
          </div>
          <div className="text-[11px] text-[var(--season-muted)] mt-1 tabular-nums">
            {scenario === 'original' && !isFiltered && season === 'all' && !hasCustomCsv
              ? `Matches ${formatStandardNumber(ORIGINAL_BACKEND_TOTALS.unmet)}`
              : 'Filtered total'}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--season-muted)]">Weighted Coverage</div>
          <div
            className="text-2xl md:text-3xl font-medium text-[var(--season-ink)] mt-1 tabular-nums"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {formatPercent(summary.coveragePct)}
          </div>
          <div className="text-[11px] text-[var(--season-muted)] mt-1">
            {scenario === 'original' ? 'Recorded backend allocation' : 'Local-only inventory simulation'}
          </div>
        </div>
      </div>

      {/* Filters & CSV Actions Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
          <select
            aria-label="Filter by state"
            value={stateFilter}
            onChange={(e) => {
              setStateFilter(e.target.value);
              setDistrictFilter('all');
            }}
            className="px-3.5 py-2.5 rounded-xl bg-[var(--season-surface)] border border-[var(--season-border)] text-sm text-[var(--season-ink)] cursor-pointer"
          >
            <option value="all">All States & UTs</option>
            {STATES_LIST.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by district"
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-[var(--season-surface)] border border-[var(--season-border)] text-sm text-[var(--season-ink)] cursor-pointer"
          >
            <option value="all">All Districts ({availableDistrictsInState.length})</option>
            {availableDistrictsInState.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by resource"
            value={resourceFilter}
            onChange={(e) => setResourceFilter(e.target.value as ResourceId | 'all')}
            className="px-3.5 py-2.5 rounded-xl bg-[var(--season-surface)] border border-[var(--season-border)] text-sm text-[var(--season-ink)] cursor-pointer"
          >
            <option value="all">All Resources</option>
            {RESOURCE_DEFINITIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.unit})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by weather event"
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value as WeatherEventType | 'all')}
            className="px-3.5 py-2.5 rounded-xl bg-[var(--season-surface)] border border-[var(--season-border)] text-sm text-[var(--season-ink)] cursor-pointer"
          >
            <option value="all">
              {season === 'all' ? 'All Weather Events' : `Season Default (${effectiveEventFilter})`}
            </option>
            <option value="Cold">Cold</option>
            <option value="Heat">Heat</option>
            <option value="Heavy Rainfall">Heavy Rainfall</option>
            <option value="Normal">Normal</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isFiltered && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium text-[var(--season-muted)] hover:text-[var(--season-ink)] hover:bg-[var(--season-surface-alt)] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportCsv(file);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[var(--season-surface)] border border-[var(--season-border)] text-xs font-semibold text-[var(--season-ink)] hover:bg-[var(--season-surface-alt)] transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Load CSV</span>
          </button>

          {hasCustomCsv && (
            <button
              type="button"
              onClick={onResetCsv}
              className="px-3 py-2.5 rounded-xl text-xs font-medium text-[#9a3412] hover:bg-[#f7e6dc] transition-colors cursor-pointer"
            >
              Restore Baseline
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              exportDistrictsToCsv(
                filteredDistricts,
                scenario,
                `climacare-${scenario}-${season}.csv`
              )
            }
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--season-accent)] text-[var(--season-accent-ink)] text-xs font-semibold hover:bg-[var(--season-accent-hover)] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {csvNotice && (
        <div
          role="status"
          className={`mb-6 px-4 py-3 rounded-xl text-xs font-medium border ${
            csvNotice.type === 'success'
              ? 'bg-[#e3f2ed] border-[#b7ddd0] text-[#114a3b]'
              : 'bg-[#faeae3] border-[#e8c1b1] text-[#8a3214]'
          }`}
        >
          {csvNotice.message}
        </div>
      )}

      {/* Plain-Language Generated Insight */}
      <p className="text-sm md:text-[15px] text-[var(--season-ink)]/90 leading-relaxed mb-8 pb-6 border-b border-[var(--season-border)] max-w-4xl">
        <strong className="font-semibold text-[var(--season-accent)]">Key takeaway:</strong>{' '}
        {insightText}
      </p>

      {/* Resource Cards Grid with Custom Animated SVG Illustrations */}
      {resourceSummaries.length === 0 ? (
        <div className="p-12 rounded-3xl bg-[var(--season-surface)] border border-[var(--season-border)] text-center text-sm text-[var(--season-muted)]">
          No emergency resource categories match the selected weather event filter. Choose Cold, Heat, or Heavy Rainfall to inspect allocations.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {resourceSummaries.map((res) => {
            const evColor = EVENT_COLORS[res.eventType];
            const fillRatio = res.required > 0 ? Math.min(1, res.allocated / res.required) : 0;
            const localShare = res.required > 0 ? (res.allocatedLocal / res.required) * 100 : 0;
            const redistShare = res.required > 0 ? (res.redistributed / res.required) * 100 : 0;

            return (
              <div
                key={res.resourceId}
                className="p-6 rounded-3xl bg-[var(--season-surface)] border border-[var(--season-border)] flex flex-col justify-between transition-colors hover:border-[var(--season-accent)]/45"
              >
                <div>
                  <div className="flex items-start gap-4 mb-5">
                    <ResourceIllustration
                      resourceId={res.resourceId}
                      fillRatio={fillRatio}
                      className="w-16 h-16 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium mb-1" style={{ color: evColor.text }}>
                        {res.eventType} · {res.unit}
                      </p>
                      <h3 className="text-lg font-semibold text-[var(--season-ink)] leading-snug">
                        {res.name}
                      </h3>
                      <p className="text-xs font-mono text-[var(--season-muted)] mt-1 tabular-nums">
                        {formatPercent(res.coveragePct)} weighted coverage
                      </p>
                    </div>
                  </div>

                  {/* Animated Allocation Comparison Track */}
                  <div className="mb-5">
                    <div className="h-2.5 w-full rounded-full bg-[var(--season-surface-alt)] overflow-hidden flex">
                      <div
                        className="h-full transition-all duration-500"
                        style={{
                          width: `${Math.max(res.allocatedLocal > 0 ? 2 : 0, localShare)}%`,
                          backgroundColor: evColor.fill,
                        }}
                      />
                      <div
                        className="h-full transition-all duration-500"
                        style={{
                          width: `${Math.max(res.redistributed > 0 ? 1.5 : 0, redistShare)}%`,
                          backgroundColor: 'var(--season-warm-highlight)',
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--season-muted)] mt-1.5 tabular-nums">
                      <span>Local & Redistributed</span>
                      <span>Required: {formatCompact(res.required)} {res.unit}</span>
                    </div>
                  </div>
                </div>

                {/* Exact Data Table Rows */}
                <dl className="divide-y divide-[var(--season-border)]/65 text-xs tabular-nums">
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[var(--season-muted)]">Required quantity</dt>
                    <dd className="font-semibold text-[var(--season-ink)]">
                      {formatStandardNumber(res.required)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[var(--season-muted)]">Available inventory</dt>
                    <dd className="font-medium text-[var(--season-ink)]">
                      {formatStandardNumber(res.availableInventory)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[var(--season-muted)]">Locally allocated</dt>
                    <dd className="font-medium text-[var(--season-ink)]">
                      {formatStandardNumber(res.allocatedLocal)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <dt className="text-[var(--season-muted)]">Redistributed</dt>
                    <dd className="font-medium text-[var(--season-ink)]">
                      {formatStandardNumber(res.redistributed)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between pt-2.5">
                    <dt className="font-medium text-[#9a3412]">Remaining unmet need</dt>
                    <dd className="font-semibold text-[#9a3412]">
                      {formatStandardNumber(res.unmet)}
                    </dd>
                  </div>
                </dl>
              </div>
            );
          })}
        </div>
      )}

      {/* Weighted Coverage Comparison Chart */}
      {chartData.length > 1 && (
        <div className="mt-8 p-6 md:p-7 rounded-3xl bg-[var(--season-surface)] border border-[var(--season-border)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="text-base font-semibold text-[var(--season-ink)]">
                Weighted coverage by resource category (%)
              </h3>
              <p className="text-xs text-[var(--season-muted)] mt-0.5">
                Comparing share of estimated 2024 demand met under the{' '}
                {scenario === 'original' ? 'recorded backend' : 'local-only inventory'} scenario.
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#52615d' }}
                  axisLine={false}
                  tickLine={false}
                  angle={-15}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#52615d' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  formatter={(value: unknown, _name: unknown, item: { payload?: { unit?: string; allocated?: number; required?: number } }) => [
                    `${Number(value).toFixed(2)}% (${formatStandardNumber(item?.payload?.allocated || 0)} / ${formatStandardNumber(item?.payload?.required || 0)} ${item?.payload?.unit || ''})`,
                    'Weighted Coverage',
                  ]}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #d7dfd9',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="coveragePct" radius={[8, 8, 0, 0]} maxBarSize={52}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </section>
  );
}
