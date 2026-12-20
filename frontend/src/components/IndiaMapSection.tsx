import React, { useMemo, useState } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { FeatureCollection, Feature, Geometry } from 'geojson';
import { ArrowLeft, ChevronRight, Search, X } from 'lucide-react';
import indiaTopoRaw from '../data/india-topo.json';
import { getDistrictTotals, STATES_LIST } from '../data/climateData';
import {
  AllocationScenario,
  DistrictRecord,
  MapMetricMode,
  SeasonId,
  WeatherEventType,
} from '../types/climate';
import {
  EVENT_COLORS,
  formatCompact,
  formatPercent,
  SEASON_CONFIGS,
} from '../data/seasons';
import { WeatherEventIcon } from './Illustrations';

interface IndiaMapSectionProps {
  districts: DistrictRecord[];
  season: SeasonId;
  scenario: AllocationScenario;
  selectedDistrictId: string | null;
  onSelectDistrict: (district: DistrictRecord) => void;
  focusedState: string | null;
  onFocusState: (state: string | null) => void;
}

const SVG_WIDTH = 640;
const SVG_HEIGHT = 700;

interface DistrictFeatureProps {
  district?: string;
  dt_code?: string;
  st_nm?: string;
  st_code?: string;
}

interface StateFeatureProps {
  st_nm?: string;
  st_code?: string;
}

const topology = indiaTopoRaw as unknown as Topology<{
  districts: GeometryCollection<DistrictFeatureProps>;
  states: GeometryCollection<StateFeatureProps>;
}>;

const ALL_DISTRICT_FEATURES = feature(
  topology,
  topology.objects.districts
) as unknown as FeatureCollection<Geometry, DistrictFeatureProps>;

const ALL_STATE_FEATURES = feature(
  topology,
  topology.objects.states
) as unknown as FeatureCollection<Geometry, StateFeatureProps>;

function getShortageColor(unmet: number, maxUnmet: number): string {
  if (unmet <= 0) return '#e3e8e5';
  const ratio = Math.min(1, Math.pow(unmet / Math.max(1, maxUnmet), 0.42));
  if (ratio > 0.78) return '#8f2d1b';
  if (ratio > 0.56) return '#b94b2a';
  if (ratio > 0.36) return '#d87d45';
  if (ratio > 0.18) return '#e9b27a';
  return '#f2d9b8';
}

function getCoverageColor(coveragePct: number, required: number): string {
  if (required <= 0) return '#e3e8e5';
  if (coveragePct >= 2.0) return '#0f5e4b';
  if (coveragePct >= 0.75) return '#27826c';
  if (coveragePct >= 0.35) return '#5fa392';
  if (coveragePct >= 0.15) return '#a4c8be';
  return '#d6e3df';
}

export function IndiaMapSection({
  districts,
  season,
  scenario,
  selectedDistrictId,
  onSelectDistrict,
  focusedState,
  onFocusState,
}: IndiaMapSectionProps) {
  const [metricMode, setMetricMode] = useState<MapMetricMode>('risk');
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);

  const seasonEventFilter = SEASON_CONFIGS[season].eventFilter;

  // Map topojson index/code to DistrictRecord reliably
  const districtByKey = useMemo(() => {
    const map = new Map<string, DistrictRecord>();
    for (const d of districts) {
      map.set(`${d.stCode}-${d.dtCode}-${d.name.toLowerCase()}`, d);
      map.set(`${d.state.toLowerCase()}::${d.name.toLowerCase()}`, d);
    }
    return map;
  }, [districts]);

  const matchFeatureToDistrict = (f: Feature<Geometry, DistrictFeatureProps>): DistrictRecord | undefined => {
    const name = (f.properties?.district || '').trim().toLowerCase();
    const state = (f.properties?.st_nm || '').trim().toLowerCase();
    const stCode = String(f.properties?.st_code || '');
    const dtCode = String(f.properties?.dt_code || '');
    return (
      districtByKey.get(`${stCode}-${dtCode}-${name}`) ||
      districtByKey.get(`${state}::${name}`)
    );
  };

  // Compute map projection fitting either all India or the clicked state
  const { pathGenerator, visibleDistrictFeatures, visibleStateFeatures } = useMemo(() => {
    const targetStates = focusedState
      ? ALL_STATE_FEATURES.features.filter((f) => f.properties?.st_nm === focusedState)
      : ALL_STATE_FEATURES.features;

    const targetDistricts = focusedState
      ? ALL_DISTRICT_FEATURES.features.filter((f) => f.properties?.st_nm === focusedState)
      : ALL_DISTRICT_FEATURES.features;

    const fitCollection: FeatureCollection = {
      type: 'FeatureCollection',
      features: targetStates.length > 0 ? targetStates : targetDistricts,
    };

    const projection = geoMercator().fitExtent(
      [
        [24, 24],
        [SVG_WIDTH - 24, SVG_HEIGHT - 24],
      ],
      fitCollection
    );

    return {
      pathGenerator: geoPath().projection(projection),
      visibleDistrictFeatures: targetDistricts,
      visibleStateFeatures: targetStates,
    };
  }, [focusedState]);

  const maxUnmet = useMemo(() => {
    let m = 1;
    for (const d of districts) {
      const t = getDistrictTotals(d, scenario);
      if (t.unmet > m) m = t.unmet;
    }
    return m;
  }, [districts, scenario]);

  // Precompute SVG paths so hover/selection feels instantaneous
  const renderedDistricts = useMemo(() => {
    return visibleDistrictFeatures.map((f, idx) => {
      const record = matchFeatureToDistrict(f);
      const d = pathGenerator(f) || '';
      const stCode = f.properties?.st_code || 's';
      const dtCode = f.properties?.dt_code || 'd';
      return {
        key: `${stCode}-${dtCode}-${focusedState ? 'st' : 'in'}-${idx}`,
        d,
        record,
      };
    });
  }, [visibleDistrictFeatures, pathGenerator, districtByKey, focusedState]);

  const renderedStates = useMemo(() => {
    return visibleStateFeatures.map((f, idx) => ({
      key: `${f.properties?.st_nm || 'st'}-${idx}`,
      name: f.properties?.st_nm || '',
      d: pathGenerator(f) || '',
    }));
  }, [visibleStateFeatures, pathGenerator]);

  // Search results (both states and districts)
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { states: [] as string[], districts: [] as DistrictRecord[] };
    const matchedStates = STATES_LIST.filter((s) => s.toLowerCase().includes(q)).slice(0, 4);
    const matchedDistricts = districts
      .filter((d) => d.name.toLowerCase().includes(q) || d.state.toLowerCase().includes(q))
      .sort((a, b) => b.priorityScore - a.priorityScore)
      .slice(0, 6);
    return { states: matchedStates, districts: matchedDistricts };
  }, [searchQuery, districts]);

  // Sidebar ranked spotlight districts
  const rankedDistricts = useMemo(() => {
    return districts
      .filter((d) => (focusedState ? d.state === focusedState : true))
      .filter((d) => (seasonEventFilter === 'All' ? true : d.eventType === seasonEventFilter))
      .sort((a, b) => {
        if (metricMode === 'shortage') {
          return getDistrictTotals(b, scenario).unmet - getDistrictTotals(a, scenario).unmet;
        }
        if (metricMode === 'coverage') {
          const covA = getDistrictTotals(a, scenario).coveragePct;
          const covB = getDistrictTotals(b, scenario).coveragePct;
          return covA - covB;
        }
        return b.priorityScore - a.priorityScore;
      })
      .slice(0, 8);
  }, [districts, focusedState, seasonEventFilter, metricMode, scenario]);

  const hoveredDistrict = useMemo(
    () => (hoveredId ? districts.find((d) => d.id === hoveredId) || null : null),
    [hoveredId, districts]
  );

  // Event counts for accessible legend
  const legendCounts = useMemo(() => {
    const scoped = focusedState ? districts.filter((d) => d.state === focusedState) : districts;
    return {
      Cold: scoped.filter((d) => d.eventType === 'Cold').length,
      Heat: scoped.filter((d) => d.eventType === 'Heat').length,
      'Heavy Rainfall': scoped.filter((d) => d.eventType === 'Heavy Rainfall').length,
      Normal: scoped.filter((d) => d.eventType === 'Normal').length,
    };
  }, [districts, focusedState]);

  const getFill = (record?: DistrictRecord) => {
    if (!record) return '#dce2de';
    const matchesSeason = seasonEventFilter === 'All' || record.eventType === seasonEventFilter;
    if (!matchesSeason) return '#eaeeec';

    if (metricMode === 'risk') {
      return EVENT_COLORS[record.eventType].fill;
    }
    const t = getDistrictTotals(record, scenario);
    if (metricMode === 'shortage') {
      return getShortageColor(t.unmet, maxUnmet);
    }
    return getCoverageColor(t.coveragePct, t.required);
  };

  return (
    <section id="explore" className="max-w-7xl mx-auto px-5 md:px-8 py-14 md:py-20">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
        <div>
          <p className="text-xs font-medium tracking-wide text-[var(--season-muted)] mb-2">
            Interactive India Map · Census 2011 district boundaries
          </p>
          <h2
            className="text-3xl md:text-4xl font-medium tracking-tight text-[var(--season-ink)]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {focusedState ? focusedState : 'Where weather meets need'}
          </h2>
          <p className="text-sm text-[var(--season-muted)] mt-2 max-w-xl">
            {focusedState
              ? `Inspecting district boundaries across ${focusedState}. Select a matched district for its report.`
              : 'Hover to preview risk and coverage. Select a matched district for its report, or search for any district.'}
          </p>
        </div>

        {/* Map Metric Switcher */}
        <div
          role="group"
          aria-label="Map layer metric"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--season-surface-alt)] self-start lg:self-auto"
        >
          {(
            [
              { id: 'risk', label: 'Weather Risk' },
              { id: 'shortage', label: 'Resource Shortage' },
              { id: 'coverage', label: 'Coverage' },
            ] as const
          ).map((tab) => {
            const active = metricMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMetricMode(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs md:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[var(--season-surface)] text-[var(--season-ink)] shadow-sm'
                    : 'text-[var(--season-muted)] hover:text-[var(--season-ink)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Map Canvas (Left 7 cols) + Priority & Search Panel (Right 5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Map Container */}
        <div className="lg:col-span-7 relative rounded-3xl bg-[var(--season-map-bg)] border border-[var(--season-border)] overflow-hidden flex flex-col justify-between min-h-[540px] md:min-h-[620px]">
          {/* Map Top Overlay Controls */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 p-4 md:p-5">
            <div className="flex items-center gap-2">
              {focusedState ? (
                <button
                  type="button"
                  onClick={() => onFocusState(null)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--season-surface)] border border-[var(--season-border)] text-xs font-semibold text-[var(--season-ink)] hover:bg-[var(--season-accent-soft)] transition-colors shadow-xs cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>All India</span>
                </button>
              ) : (
                <span className="text-xs font-medium text-[var(--season-muted)] px-1">
                  {seasonEventFilter === 'All'
                    ? 'Showing all map boundaries'
                    : `Highlighting ${seasonEventFilter} districts`}
                </span>
              )}
            </div>

            <select
              aria-label="Filter map by state"
              value={focusedState || ''}
              onChange={(e) => onFocusState(e.target.value || null)}
              className="px-3.5 py-2 rounded-xl bg-[var(--season-surface)] border border-[var(--season-border)] text-xs font-medium text-[var(--season-ink)] cursor-pointer max-w-[220px]"
            >
              <option value="">All States & UTs (36)</option>
              {STATES_LIST.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {/* Interactive SVG Map */}
          <div
            className="relative flex-1 flex items-center justify-center px-2 pb-2"
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setPointerPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
            }}
            onMouseLeave={() => {
              setHoveredId(null);
              setPointerPos(null);
            }}
          >
            <svg
              viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
              className="w-full h-auto max-h-[540px] select-none"
              role="img"
              aria-label="Interactive choropleth map of Indian districts showing climate risk, resource shortage, or coverage"
            >
              {/* District polygons */}
              <g>
                {renderedDistricts.map(({ key, d, record }) => {
                  const isHovered = record && hoveredId === record.id;
                  const isSelected = record && selectedDistrictId === record.id;
                  return (
                    <path
                      key={key}
                      d={d}
                      fill={getFill(record)}
                      stroke={isSelected || isHovered ? '#111827' : 'rgba(255,255,255,0.52)'}
                      strokeWidth={isSelected ? 1.8 : isHovered ? 1.25 : focusedState ? 0.65 : 0.35}
                      className="transition-colors duration-150 cursor-pointer outline-none"
                      tabIndex={record && focusedState ? 0 : -1}
                      aria-label={
                        record
                          ? `${record.name}, ${record.state}: ${record.eventType}, estimated exposure ${record.estimatedExposure.toLocaleString('en-IN')}`
                          : undefined
                      }
                      onMouseEnter={() => {
                        if (record) setHoveredId(record.id);
                      }}
                      onClick={() => {
                        if (record) onSelectDistrict(record);
                      }}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && record) {
                          e.preventDefault();
                          onSelectDistrict(record);
                        }
                      }}
                    />
                  );
                })}
              </g>

              {/* State border overlay for geographic clarity */}
              <g pointerEvents="none">
                {renderedStates.map((st) => (
                  <path
                    key={st.key}
                    d={st.d}
                    fill="none"
                    stroke="rgba(23, 35, 33, 0.34)"
                    strokeWidth={focusedState ? 1.4 : 0.72}
                    strokeLinejoin="round"
                  />
                ))}
              </g>
            </svg>

            {/* Hover Preview Tooltip */}
            {hoveredDistrict && pointerPos && (
              <div
                className="pointer-events-none absolute z-20 w-60 rounded-xl bg-[var(--season-surface)]/95 backdrop-blur-md border border-[var(--season-border)] shadow-lg p-3.5 text-xs"
                style={{
                  left: Math.min(pointerPos.x + 14, 340),
                  top: Math.max(12, pointerPos.y - 24),
                }}
              >
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <div>
                    <div className="font-semibold text-[var(--season-ink)] text-sm leading-tight">
                      {hoveredDistrict.name}
                    </div>
                    <div className="text-[var(--season-muted)] mt-0.5">{hoveredDistrict.state}</div>
                  </div>
                  <span
                    className="inline-flex items-center justify-center w-6 h-6 rounded-lg shrink-0"
                    style={{
                      backgroundColor: EVENT_COLORS[hoveredDistrict.eventType].bgSoft,
                      color: EVENT_COLORS[hoveredDistrict.eventType].text,
                    }}
                  >
                    <WeatherEventIcon event={hoveredDistrict.eventType} className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="pt-2 mt-2 border-t border-[var(--season-border)]/70 grid grid-cols-2 gap-2 tabular-nums">
                  <div>
                    <div className="text-[var(--season-muted)]">Condition</div>
                    <div className="font-medium text-[var(--season-ink)]">{hoveredDistrict.eventType}</div>
                  </div>
                  <div>
                    <div className="text-[var(--season-muted)]">Est. Exposure</div>
                    <div className="font-medium text-[var(--season-ink)]">
                      {formatCompact(hoveredDistrict.estimatedExposure)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--season-muted)]">Unmet Need</div>
                    <div className="font-medium text-[var(--season-ink)]">
                      {formatCompact(getDistrictTotals(hoveredDistrict, scenario).unmet)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--season-muted)]">Coverage</div>
                    <div className="font-medium text-[var(--season-ink)]">
                      {formatPercent(getDistrictTotals(hoveredDistrict, scenario).coveragePct)}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Accessible Color-Coded Legend */}
          <div className="px-4 md:px-5 py-3.5 border-t border-[var(--season-border)]/70 bg-[var(--season-surface)]/70 backdrop-blur-sm">
            {metricMode === 'risk' ? (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                {(['Cold', 'Heat', 'Heavy Rainfall', 'Normal'] as WeatherEventType[]).map((ev) => (
                  <div key={ev} className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-xs border border-black/15 shrink-0"
                      style={{ backgroundColor: EVENT_COLORS[ev].fill }}
                      aria-hidden="true"
                    />
                    <span className="text-[var(--season-ink)] font-medium">{ev}</span>
                    <span className="text-[var(--season-muted)] tabular-nums">({legendCounts[ev]})</span>
                  </div>
                ))}
              </div>
            ) : metricMode === 'shortage' ? (
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-medium text-[var(--season-ink)]">Remaining Shortage:</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[var(--season-muted)]">Low</span>
                  {['#f2d9b8', '#e9b27a', '#d87d45', '#b94b2a', '#8f2d1b'].map((c) => (
                    <span key={c} className="w-6 h-2.5 rounded-xs border border-black/10" style={{ backgroundColor: c }} />
                  ))}
                  <span className="text-[var(--season-muted)]">Highest</span>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-medium text-[var(--season-ink)]">Weighted Coverage:</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[var(--season-muted)]">&lt;0.15%</span>
                  {['#d6e3df', '#a4c8be', '#5fa392', '#27826c', '#0f5e4b'].map((c) => (
                    <span key={c} className="w-6 h-2.5 rounded-xs border border-black/10" style={{ backgroundColor: c }} />
                  ))}
                  <span className="text-[var(--season-muted)]">&ge;2.0%</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Side Panel: Search + Ranked Priority List */}
        <div className="lg:col-span-5 flex flex-col rounded-3xl bg-[var(--season-surface)] border border-[var(--season-border)] overflow-hidden">
          <div className="p-5 md:p-6 border-b border-[var(--season-border)]">
            <label htmlFor="district-search" className="block text-sm font-semibold text-[var(--season-ink)] mb-2">
              Find a district or state
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--season-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="district-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Wayanad, Leh, Jaisalmer, Kerala..."
                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[var(--season-bg)] border border-[var(--season-border)] text-sm text-[var(--season-ink)] placeholder:text-[var(--season-muted)]/80"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--season-muted)] hover:text-[var(--season-ink)] cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Instant Search Results */}
            {searchQuery.trim() && (
              <div className="mt-3 rounded-xl border border-[var(--season-border)] bg-[var(--season-bg)]/60 divide-y divide-[var(--season-border)]/70 max-h-60 overflow-y-auto">
                {searchResults.states.length === 0 && searchResults.districts.length === 0 && (
                  <p className="p-3 text-xs text-[var(--season-muted)]">No matching districts or states found.</p>
                )}
                {searchResults.states.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      onFocusState(st);
                      setSearchQuery('');
                    }}
                    className="w-full px-3.5 py-2.5 text-left flex items-center justify-between text-xs hover:bg-[var(--season-accent-soft)] transition-colors cursor-pointer"
                  >
                    <span className="font-semibold text-[var(--season-ink)]">{st}</span>
                    <span className="text-[var(--season-muted)]">Zoom to state</span>
                  </button>
                ))}
                {searchResults.districts.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      onSelectDistrict(d);
                      setSearchQuery('');
                    }}
                    className="w-full px-3.5 py-2.5 text-left flex items-center justify-between text-xs hover:bg-[var(--season-accent-soft)] transition-colors cursor-pointer"
                  >
                    <div>
                      <span className="font-semibold text-[var(--season-ink)]">{d.name}</span>
                      <span className="text-[var(--season-muted)]"> · {d.state}</span>
                    </div>
                    <span className="text-[var(--season-muted)]">{d.eventType}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Ranked District List */}
          <div className="p-5 md:p-6 flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-[var(--season-ink)]">
                {metricMode === 'shortage'
                  ? 'Largest remaining shortages'
                  : metricMode === 'coverage'
                  ? 'Lowest modeled coverage'
                  : 'Highest priority districts'}
              </h3>
              <span className="text-xs text-[var(--season-muted)]">
                {focusedState || SEASON_CONFIGS[season].label}
              </span>
            </div>

            <div className="divide-y divide-[var(--season-border)]/70 flex-1">
              {rankedDistricts.length === 0 ? (
                <div className="py-12 text-center text-sm text-[var(--season-muted)]">
                  No districts in {focusedState} match the {SEASON_CONFIGS[season].label} weather event filter. Switch to All Seasons to view every district in this state.
                </div>
              ) : (
                rankedDistricts.map((d, idx) => {
                  const t = getDistrictTotals(d, scenario);
                  const isSelected = selectedDistrictId === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onSelectDistrict(d)}
                      onMouseEnter={() => setHoveredId(d.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      className={`w-full py-3.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--season-accent-soft)]'
                          : 'hover:bg-[var(--season-surface-alt)]/65'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-xs font-mono text-[var(--season-muted)] tabular-nums w-5 shrink-0">
                          0{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--season-ink)] truncate">
                            {d.name}
                          </div>
                          <div className="text-xs text-[var(--season-muted)] truncate">
                            {d.state} · {d.eventType}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right tabular-nums">
                          <div className="text-xs font-semibold text-[var(--season-ink)]">
                            {metricMode === 'shortage'
                              ? formatCompact(t.unmet)
                              : metricMode === 'coverage'
                              ? formatPercent(t.coveragePct)
                              : `Score ${d.priorityScore}`}
                          </div>
                          <div className="text-[11px] text-[var(--season-muted)]">
                            {formatCompact(d.estimatedExposure)} exposed
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[var(--season-muted)]" />
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <p className="mt-4 pt-3 border-t border-[var(--season-border)]/70 text-[11px] text-[var(--season-muted)] leading-relaxed">
              Geographic boundaries reflect the bundled Census 2011 topology. Renamed or unmatched
              backend districts remain available in search and the priority list; their older
              boundaries are not assigned misleading data.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
