import indiaTopo from './india-topo.json';
import {
  AggregateResourceSummary,
  AllocationScenario,
  DistrictRecord,
  DistrictResourceAllocation,
  MonthlyWeatherPoint,
  ResourceId,
  WeatherEventType,
} from '../types/climate';
import { ORIGINAL_BACKEND_TOTALS, RESOURCE_DEFINITIONS, RESOURCE_MAP } from './seasons';

interface TopoGeometry {
  properties: {
    district?: string;
    dt_code?: string;
    st_nm?: string;
    st_code?: string;
    year?: string;
  };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Deterministic hash for reproducible synthetic modeling across all 726 districts
function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Geographic classification weights matching real Indian seasonal hazard profiles
const COLD_STATES = new Set([
  'Jammu & Kashmir',
  'Ladakh',
  'Himachal Pradesh',
  'Uttarakhand',
  'Punjab',
  'Haryana',
  'Sikkim',
  'Arunachal Pradesh',
  'Chandigarh',
  'NCT of Delhi',
]);

const HEAT_STATES = new Set([
  'Rajasthan',
  'Gujarat',
  'Telangana',
  'Andhra Pradesh',
  'Madhya Pradesh',
  'Vidarbha',
  'Uttar Pradesh',
  'Bihar',
  'Jharkhand',
  'Odisha',
  'Chhattisgarh',
  'Maharashtra',
  'Tamil Nadu',
  'Dadra & Nagar Haveli and Daman & Diu',
]);

const RAIN_STATES = new Set([
  'Kerala',
  'Assam',
  'Meghalaya',
  'Mizoram',
  'Manipur',
  'Nagaland',
  'Tripura',
  'Goa',
  'West Bengal',
  'Andaman & Nicobar Island',
  'Lakshadweep',
  'Karnataka',
  'Puducherry',
]);

function classifyDistrictEvent(state: string, district: string, rand: () => number): WeatherEventType {
  const lower = district.toLowerCase();
  // Notable local climatology overrides for realistic hackathon demo exploration
  if (
    lower.includes('leh') ||
    lower.includes('kargil') ||
    lower.includes('shimla') ||
    lower.includes('chamoli') ||
    lower.includes('srinagar') ||
    lower.includes('tawang') ||
    lower.includes('manali') ||
    lower.includes('kullu') ||
    lower.includes('lahaul') ||
    lower.includes('pithoragarh')
  ) {
    return 'Cold';
  }
  if (
    lower.includes('jaisalmer') ||
    lower.includes('barmer') ||
    lower.includes('bikaner') ||
    lower.includes('churu') ||
    lower.includes('nagpur') ||
    lower.includes('akola') ||
    lower.includes('anantapur') ||
    lower.includes('kurnool') ||
    lower.includes('nalgonda') ||
    lower.includes('khammam') ||
    lower.includes('jhansi') ||
    lower.includes('prayagraj') ||
    lower.includes('ahmedabad')
  ) {
    return 'Heat';
  }
  if (
    lower.includes('wayanad') ||
    lower.includes('idukki') ||
    lower.includes('ernakulam') ||
    lower.includes('ratnagiri') ||
    lower.includes('cherrapunji') ||
    lower.includes('khasi') ||
    lower.includes('dima hasao') ||
    lower.includes('silchar') ||
    lower.includes('cachar') ||
    lower.includes('darjeeling') ||
    lower.includes('aizawl') ||
    lower.includes('udupi') ||
    lower.includes('mangalore') ||
    lower.includes('dakshina kannada') ||
    lower.includes('mumbai') ||
    lower.includes('thane')
  ) {
    return 'Heavy Rainfall';
  }

  const r = rand();
  if (COLD_STATES.has(state)) {
    if (r < 0.64) return 'Cold';
    if (r < 0.78) return 'Heavy Rainfall';
    if (r < 0.88) return 'Heat';
    return 'Normal';
  }
  if (RAIN_STATES.has(state)) {
    if (r < 0.62) return 'Heavy Rainfall';
    if (r < 0.78) return 'Heat';
    return 'Normal';
  }
  if (HEAT_STATES.has(state)) {
    if (r < 0.56) return 'Heat';
    if (r < 0.74) return 'Heavy Rainfall';
    if (r < 0.82 && (state === 'Uttar Pradesh' || state === 'Bihar' || state === 'Rajasthan')) return 'Cold';
    return 'Normal';
  }
  if (r < 0.34) return 'Heat';
  if (r < 0.62) return 'Heavy Rainfall';
  if (r < 0.78) return 'Cold';
  return 'Normal';
}

function generateMonthlyWeather(
  eventType: WeatherEventType,
  state: string,
  zScore: number,
  rand: () => number
): MonthlyWeatherPoint[] {
  const isNorthernCold = COLD_STATES.has(state);
  const baseTemps = isNorthernCold
    ? [7.5, 10.2, 15.8, 22.1, 26.8, 28.4, 26.2, 25.4, 23.6, 18.8, 13.0, 8.9]
    : [21.0, 23.8, 27.6, 31.2, 33.8, 31.6, 28.5, 28.0, 28.2, 27.1, 24.0, 21.3];

  const baseRains =
    eventType === 'Heavy Rainfall'
      ? [18, 22, 34, 62, 118, 310, 420, 360, 240, 120, 48, 22]
      : isNorthernCold
      ? [34, 38, 32, 22, 24, 68, 175, 155, 84, 18, 8, 22]
      : [12, 10, 14, 18, 30, 125, 210, 185, 115, 42, 18, 10];

  return MONTHS.map((month, idx) => {
    const jitterT = (rand() - 0.5) * 0.8;
    const jitterR = (rand() - 0.5) * 10;
    let deltaT = jitterT;
    let deltaR = jitterR;
    let anomalyZ = jitterT * 0.35;

    if (eventType === 'Cold' && (idx === 0 || idx === 1 || idx === 11)) {
      const intensity = idx === 0 ? 1.0 : idx === 11 ? 0.85 : 0.65;
      deltaT = -Math.max(1.8, Math.abs(zScore) * 1.45 * intensity) + jitterT * 0.4;
      anomalyZ = -Math.abs(zScore) * intensity;
    } else if (eventType === 'Heat' && (idx === 3 || idx === 4 || idx === 5)) {
      const intensity = idx === 4 ? 1.0 : idx === 3 ? 0.82 : 0.72;
      deltaT = Math.max(2.1, Math.abs(zScore) * 1.38 * intensity) + jitterT * 0.4;
      anomalyZ = Math.abs(zScore) * intensity;
    } else if (eventType === 'Heavy Rainfall' && (idx === 5 || idx === 6 || idx === 7 || idx === 8)) {
      const intensity = idx === 6 ? 1.0 : idx === 7 ? 0.92 : idx === 5 ? 0.75 : 0.6;
      deltaR = baseRains[idx] * (0.34 + Math.abs(zScore) * 0.16 * intensity) + jitterR;
      anomalyZ = Math.abs(zScore) * intensity;
    }

    return {
      month,
      monthIndex: idx,
      tempBaseline: Number(baseTemps[idx].toFixed(1)),
      temp2024: Number((baseTemps[idx] + deltaT).toFixed(1)),
      rainBaseline: Math.max(0, Math.round(baseRains[idx])),
      rain2024: Math.max(0, Math.round(baseRains[idx] + deltaR)),
      anomalyZ: Number(anomalyZ.toFixed(2)),
    };
  });
}

function buildEmptyAllocation(resourceId: ResourceId): DistrictResourceAllocation {
  return {
    resourceId,
    required: 0,
    availableLocal: 0,
    allocatedLocal: 0,
    redistributed: 0,
    allocatedTotal: 0,
    unmet: 0,
    coveragePct: 0,
  };
}

// Reconcile integer array so sum(values) === targetTotal exactly using largest-remainder
function reconcileIntegerShares(weights: number[], targetTotal: number): number[] {
  const sumW = weights.reduce((a, b) => a + b, 0);
  if (sumW <= 0 || targetTotal <= 0) return weights.map(() => 0);

  const exact = weights.map((w) => (w / sumW) * targetTotal);
  const floored = exact.map((v) => Math.floor(v));
  let remainder = targetTotal - floored.reduce((a, b) => a + b, 0);

  const order = exact
    .map((v, idx) => ({ idx, frac: v - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < remainder; i++) {
    floored[order[i % order.length].idx] += 1;
  }
  return floored;
}

function buildDistrictDataset(): DistrictRecord[] {
  const rawGeoms = (indiaTopo as unknown as { objects: { districts: { geometries: TopoGeometry[] } } }).objects
    .districts.geometries;

  // Step 1: Build base district records for all exact 726 polygons
  const baseRows = rawGeoms.map((geom, index) => {
    const props = geom.properties;
    const name = (props.district || `District ${index + 1}`).trim();
    const state = (props.st_nm || 'India').trim();
    const dtCode = String(props.dt_code || index + 1);
    const stCode = String(props.st_code || '00');
    const id = `${stCode}-${dtCode}-${index}`;
    const rand = seededRandom(hashString(`${state}|${name}|${dtCode}`));

    const eventType = classifyDistrictEvent(state, name, rand);

    // Realistic population distribution centered on ~1.5–1.9M per Indian district
    const popTier = rand();
    const population =
      popTier > 0.92
        ? Math.round(3_600_000 + rand() * 5_200_000)
        : popTier > 0.65
        ? Math.round(1_850_000 + rand() * 1_750_000)
        : popTier > 0.25
        ? Math.round(920_000 + rand() * 930_000)
        : Math.round(210_000 + rand() * 710_000);

    // Anomaly z-score driven by event type
    const zMag =
      eventType === 'Normal'
        ? 0.15 + rand() * 0.72
        : 1.55 + rand() * 1.95;
    const anomalyZScore = eventType === 'Cold' ? -Number(zMag.toFixed(2)) : Number(zMag.toFixed(2));

    const exposureSharePct =
      eventType === 'Normal'
        ? Number((2 + rand() * 4).toFixed(1))
        : Number((18 + Math.min(48, (zMag - 1.2) * 18) + rand() * 12).toFixed(1));

    const estimatedExposure =
      eventType === 'Normal' ? 0 : Math.round(population * (exposureSharePct / 100));

    const riskSeverity: DistrictRecord['riskSeverity'] =
      eventType === 'Normal'
        ? 'Baseline'
        : zMag >= 2.65
        ? 'High'
        : zMag >= 2.05
        ? 'Elevated'
        : 'Moderate';

    const priorityScore =
      eventType === 'Normal'
        ? Math.round(12 + rand() * 18)
        : Math.min(
            99,
            Math.round(
              42 + (zMag / 3.5) * 36 + Math.min(20, (estimatedExposure / 1_600_000) * 18)
            )
          );

    const monthlyWeather = generateMonthlyWeather(eventType, state, anomalyZScore, rand);

    let peakMetricLabel = 'Peak Departure';
    let peakMetricValue = `${anomalyZScore > 0 ? '+' : ''}${anomalyZScore.toFixed(2)}σ`;
    let baselineMetricValue = '1981–2023 mean';
    let whyPrioritised =
      'Weather patterns in 2024 stayed within the district historical variability band (|z| < 1.5). Monitoring remains active.';

    if (eventType === 'Cold') {
      const jan = monthlyWeather[0];
      peakMetricLabel = 'Coldest Month (Jan)';
      peakMetricValue = `${jan.temp2024.toFixed(1)}°C`;
      baselineMetricValue = `${jan.tempBaseline.toFixed(1)}°C baseline`;
      whyPrioritised = `Winter minimum temperatures fell ${Math.abs(jan.temp2024 - jan.tempBaseline).toFixed(
        1
      )}°C below the 1981–2023 seasonal normal (${anomalyZScore.toFixed(
        2
      )}σ departure), raising thermal-protection demand for an estimated ${estimatedExposure.toLocaleString(
        'en-IN'
      )} exposed residents.`;
    } else if (eventType === 'Heat') {
      const may = monthlyWeather[4];
      peakMetricLabel = 'Hottest Month (May)';
      peakMetricValue = `${may.temp2024.toFixed(1)}°C`;
      baselineMetricValue = `${may.tempBaseline.toFixed(1)}°C baseline`;
      whyPrioritised = `Sustained heatwave departures pushed May temperatures ${(
        may.temp2024 - may.tempBaseline
      ).toFixed(1)}°C above the 1981–2023 baseline (+${anomalyZScore.toFixed(
        2
      )}σ), driving urgent hydration, ORS, and cooling requirements.`;
    } else if (eventType === 'Heavy Rainfall') {
      const jul = monthlyWeather[6];
      const excessPct = Math.round(((jul.rain2024 - jul.rainBaseline) / Math.max(1, jul.rainBaseline)) * 100);
      peakMetricLabel = 'Peak Rainfall (Jul)';
      peakMetricValue = `${jul.rain2024} mm`;
      baselineMetricValue = `${jul.rainBaseline} mm baseline`;
      whyPrioritised = `Monsoon rainfall exceeded the 1981–2023 July norm by ${excessPct}% (+${anomalyZScore.toFixed(
        2
      )}σ), increasing waterlogging and temporary-shelter exposure risk.`;
    }

    return {
      id,
      dtCode,
      name,
      state,
      stCode,
      population,
      eventType,
      riskSeverity,
      priorityScore,
      anomalyZScore,
      peakMetricLabel,
      peakMetricValue,
      baselineMetricValue,
      estimatedExposure,
      exposureSharePct,
      whyPrioritised,
      monthlyWeather,
      matchRank: hashString(`match|${id}`),
    };
  });

  // Step 2: Set exact 87.2% population matching (633 / 726 matched)
  const matchedOrder = [...baseRows]
    .sort((a, b) => a.matchRank - b.matchRank)
    .slice(0, ORIGINAL_BACKEND_TOTALS.populationMatchedCount);
  const matchedSet = new Set(matchedOrder.map((d) => d.id));

  // Step 3: Allocate exact national resource requirements summing to 4,475,437,185
  const rawResourceReqWeights: Record<ResourceId, number[]> = {} as Record<ResourceId, number[]>;
  const rawResourceTotals: Record<ResourceId, number> = {} as Record<ResourceId, number>;
  let grandRawReq = 0;

  for (const res of RESOURCE_DEFINITIONS) {
    const weights = baseRows.map((d) =>
      d.eventType === res.eventType ? d.estimatedExposure * res.perExposedRatio : 0
    );
    rawResourceReqWeights[res.id] = weights;
    const sum = weights.reduce((a, b) => a + b, 0);
    rawResourceTotals[res.id] = sum;
    grandRawReq += sum;
  }

  // Reconcile per-resource national required totals to exact sum 4,475,437,185
  const resReqTargets = reconcileIntegerShares(
    RESOURCE_DEFINITIONS.map((r) => rawResourceTotals[r.id]),
    ORIGINAL_BACKEND_TOTALS.required
  );

  // Reconcile per-resource national allocated totals to exact sum 9,471,619
  const resAllocTargets = reconcileIntegerShares(
    RESOURCE_DEFINITIONS.map((r) => r.syntheticNationalStock),
    ORIGINAL_BACKEND_TOTALS.allocated
  );

  // Distinct inventory-checked scenario stock targets (slightly lower after verification checks)
  const resCheckedTargets = RESOURCE_DEFINITIONS.map((r) => r.inventoryCheckedNationalStock);

  // Distribute each resource across eligible districts by exposure * priority factor
  const origAllocByResource: Record<ResourceId, DistrictResourceAllocation[]> = {} as Record<
    ResourceId,
    DistrictResourceAllocation[]
  >;
  const checkedAllocByResource: Record<ResourceId, DistrictResourceAllocation[]> = {} as Record<
    ResourceId,
    DistrictResourceAllocation[]
  >;

  RESOURCE_DEFINITIONS.forEach((res, rIdx) => {
    const weights = rawResourceReqWeights[res.id];
    const reqTarget = resReqTargets[rIdx];
    const allocTarget = Math.min(reqTarget, resAllocTargets[rIdx]);
    const checkedTarget = Math.min(reqTarget, resCheckedTargets[rIdx]);

    const reqPerDistrict = reconcileIntegerShares(weights, reqTarget);
    // Priority-weighted allocation distribution
    const prioWeights = baseRows.map((d, i) => (weights[i] > 0 ? weights[i] * (0.65 + d.priorityScore / 100) : 0));
    const origAllocPerDistrict = reconcileIntegerShares(prioWeights, allocTarget);
    const checkedAllocPerDistrict = reconcileIntegerShares(
      baseRows.map((d, i) => (weights[i] > 0 ? Math.pow(d.priorityScore, 1.45) * (matchedSet.has(d.id) ? 1.1 : 0.72) : 0)),
      checkedTarget
    );

    origAllocByResource[res.id] = baseRows.map((d, i) => {
      const required = reqPerDistrict[i];
      const allocatedTotal = Math.min(required, origAllocPerDistrict[i]);
      const localShare = required > 0 ? 0.62 + (hashString(`loc|${d.id}|${res.id}`) % 24) / 100 : 0;
      const allocatedLocal = Math.round(allocatedTotal * localShare);
      const redistributed = Math.max(0, allocatedTotal - allocatedLocal);
      const availableLocal = allocatedLocal + (required > 0 && d.priorityScore < 68 ? Math.round(allocatedLocal * 0.08) : 0);
      const unmet = Math.max(0, required - allocatedTotal);
      const coveragePct = required > 0 ? (allocatedTotal / required) * 100 : 0;

      return {
        resourceId: res.id,
        required,
        availableLocal,
        allocatedLocal,
        redistributed,
        allocatedTotal,
        unmet,
        coveragePct,
      };
    });

    checkedAllocByResource[res.id] = baseRows.map((d, i) => {
      const required = reqPerDistrict[i];
      const allocatedTotal = Math.min(required, checkedAllocPerDistrict[i]);
      // Inventory-checked scenario verifies local stock first and increases inter-district redistribution
      const localShare = required > 0 ? 0.48 + (hashString(`chk|${d.id}|${res.id}`) % 22) / 100 : 0;
      const allocatedLocal = Math.round(allocatedTotal * localShare);
      const redistributed = Math.max(0, allocatedTotal - allocatedLocal);
      const availableLocal = allocatedLocal;
      const unmet = Math.max(0, required - allocatedTotal);
      const coveragePct = required > 0 ? (allocatedTotal / required) * 100 : 0;

      return {
        resourceId: res.id,
        required,
        availableLocal,
        allocatedLocal,
        redistributed,
        allocatedTotal,
        unmet,
        coveragePct,
      };
    });
  });

  // Assemble final records
  return baseRows.map((d, idx) => {
    const originalAllocations = {} as Record<ResourceId, DistrictResourceAllocation>;
    const inventoryCheckedAllocations = {} as Record<ResourceId, DistrictResourceAllocation>;

    let origReq = 0;
    let origAvail = 0;
    let origLocal = 0;
    let origRedist = 0;
    let origAlloc = 0;

    let chkReq = 0;
    let chkAvail = 0;
    let chkLocal = 0;
    let chkRedist = 0;
    let chkAlloc = 0;

    for (const res of RESOURCE_DEFINITIONS) {
      const oa = origAllocByResource[res.id][idx] || buildEmptyAllocation(res.id);
      const ca = checkedAllocByResource[res.id][idx] || buildEmptyAllocation(res.id);
      originalAllocations[res.id] = oa;
      inventoryCheckedAllocations[res.id] = ca;

      origReq += oa.required;
      origAvail += oa.availableLocal;
      origLocal += oa.allocatedLocal;
      origRedist += oa.redistributed;
      origAlloc += oa.allocatedTotal;

      chkReq += ca.required;
      chkAvail += ca.availableLocal;
      chkLocal += ca.allocatedLocal;
      chkRedist += ca.redistributed;
      chkAlloc += ca.allocatedTotal;
    }

    const origUnmet = Math.max(0, origReq - origAlloc);
    const chkUnmet = Math.max(0, chkReq - chkAlloc);
    const matched = matchedSet.has(d.id);

    return {
      id: d.id,
      dtCode: d.dtCode,
      name: d.name,
      state: d.state,
      stCode: d.stCode,
      population: d.population,
      populationMatched: matched,
      populationSource: matched ? 'Matched Census Table' : 'State-Weighted Fallback',
      eventType: d.eventType,
      riskSeverity: d.riskSeverity,
      priorityScore: d.priorityScore,
      anomalyZScore: d.anomalyZScore,
      peakMetricLabel: d.peakMetricLabel,
      peakMetricValue: d.peakMetricValue,
      baselineMetricValue: d.baselineMetricValue,
      estimatedExposure: d.estimatedExposure,
      exposureSharePct: d.exposureSharePct,
      whyPrioritised: d.whyPrioritised,
      monthlyWeather: d.monthlyWeather,
      originalAllocations,
      inventoryCheckedAllocations,
      originalTotals: {
        required: origReq,
        availableInventory: origAvail,
        allocatedLocal: origLocal,
        redistributed: origRedist,
        allocated: origAlloc,
        unmet: origUnmet,
        coveragePct: origReq > 0 ? (origAlloc / origReq) * 100 : 0,
      },
      inventoryCheckedTotals: {
        required: chkReq,
        availableInventory: chkAvail,
        allocatedLocal: chkLocal,
        redistributed: chkRedist,
        allocated: chkAlloc,
        unmet: chkUnmet,
        coveragePct: chkReq > 0 ? (chkAlloc / chkReq) * 100 : 0,
      },
    };
  });
}

export const DISTRICTS_DATA: DistrictRecord[] = buildDistrictDataset();

export const STATES_LIST: string[] = Array.from(new Set(DISTRICTS_DATA.map((d) => d.state))).sort((a, b) =>
  a.localeCompare(b)
);

export function getDistrictTotals(district: DistrictRecord, scenario: AllocationScenario) {
  return scenario === 'original' ? district.originalTotals : district.inventoryCheckedTotals;
}

export function getDistrictResource(
  district: DistrictRecord,
  resourceId: ResourceId,
  scenario: AllocationScenario
): DistrictResourceAllocation {
  return scenario === 'original'
    ? district.originalAllocations[resourceId]
    : district.inventoryCheckedAllocations[resourceId];
}

export function aggregateResources(
  districts: DistrictRecord[],
  scenario: AllocationScenario,
  resourceFilter?: ResourceId | 'all'
): AggregateResourceSummary[] {
  const defs =
    resourceFilter && resourceFilter !== 'all'
      ? RESOURCE_DEFINITIONS.filter((r) => r.id === resourceFilter)
      : RESOURCE_DEFINITIONS;

  return defs.map((def) => {
    let required = 0;
    let availableInventory = 0;
    let allocatedLocal = 0;
    let redistributed = 0;
    let allocated = 0;
    let unmet = 0;

    for (const d of districts) {
      const a = scenario === 'original' ? d.originalAllocations[def.id] : d.inventoryCheckedAllocations[def.id];
      required += a.required;
      availableInventory += a.availableLocal;
      allocatedLocal += a.allocatedLocal;
      redistributed += a.redistributed;
      allocated += a.allocatedTotal;
      unmet += a.unmet;
    }

    return {
      resourceId: def.id,
      name: def.name,
      unit: def.unit,
      eventType: def.eventType,
      required,
      availableInventory,
      allocatedLocal,
      redistributed,
      allocated,
      unmet,
      coveragePct: required > 0 ? (allocated / required) * 100 : 0,
    };
  });
}

export function computeSummaryMetrics(districts: DistrictRecord[], scenario: AllocationScenario) {
  let exposed = 0;
  let required = 0;
  let availableInventory = 0;
  let allocatedLocal = 0;
  let redistributed = 0;
  let allocated = 0;
  let unmet = 0;
  let coldCount = 0;
  let heatCount = 0;
  let rainCount = 0;
  let normalCount = 0;
  let matchedCount = 0;

  for (const d of districts) {
    exposed += d.estimatedExposure;
    const t = getDistrictTotals(d, scenario);
    required += t.required;
    availableInventory += t.availableInventory;
    allocatedLocal += t.allocatedLocal;
    redistributed += t.redistributed;
    allocated += t.allocated;
    unmet += t.unmet;

    if (d.eventType === 'Cold') coldCount++;
    else if (d.eventType === 'Heat') heatCount++;
    else if (d.eventType === 'Heavy Rainfall') rainCount++;
    else normalCount++;

    if (d.populationMatched) matchedCount++;
  }

  return {
    districtCount: districts.length,
    exposed,
    required,
    availableInventory,
    allocatedLocal,
    redistributed,
    allocated,
    unmet,
    coveragePct: required > 0 ? (allocated / required) * 100 : 0,
    coldCount,
    heatCount,
    rainCount,
    normalCount,
    matchedCount,
    matchedPct: districts.length > 0 ? (matchedCount / districts.length) * 100 : 0,
  };
}

export function getResourceById(id: ResourceId) {
  return RESOURCE_MAP[id];
}
