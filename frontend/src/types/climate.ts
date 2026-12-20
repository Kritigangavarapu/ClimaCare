export type SeasonId = 'all' | 'winter' | 'summer' | 'monsoon';

export type WeatherEventType = 'Cold' | 'Heat' | 'Heavy Rainfall' | 'Normal';

export type AllocationScenario = 'original' | 'inventory_checked';

export type MapMetricMode = 'risk' | 'shortage' | 'coverage';

export type ResourceId =
  | 'blankets'
  | 'warm_clothing'
  | 'heating_support'
  | 'drinking_water'
  | 'cooling_support'
  | 'ors_packets'
  | 'emergency_supplies'
  | 'shelter_support'
  | 'rain_protection';

export interface ResourceDefinition {
  id: ResourceId;
  name: string;
  unit: string;
  unitSingular: string;
  eventType: Exclude<WeatherEventType, 'Normal'>;
  season: Exclude<SeasonId, 'all'>;
  description: string;
  perExposedRatio: number;
  syntheticNationalStock: number;
  inventoryCheckedNationalStock: number;
}

export interface MonthlyWeatherPoint {
  month: string;
  monthIndex: number;
  temp2024: number;
  tempBaseline: number;
  rain2024: number;
  rainBaseline: number;
  anomalyZ: number;
}

export interface DistrictResourceAllocation {
  resourceId: ResourceId;
  required: number;
  availableLocal: number;
  allocatedLocal: number;
  redistributed: number;
  allocatedTotal: number;
  unmet: number;
  coveragePct: number;
}

export interface DistrictRecord {
  id: string;
  dtCode: string;
  name: string;
  state: string;
  stCode: string;
  population: number;
  populationMatched: boolean;
  populationSource: 'Matched Census Table' | 'State-Weighted Fallback' | 'Unmatched Census Data';
  eventType: WeatherEventType;
  riskSeverity: 'High' | 'Elevated' | 'Moderate' | 'Baseline';
  priorityScore: number;
  anomalyZScore: number;
  peakMetricLabel: string;
  peakMetricValue: string;
  baselineMetricValue: string;
  estimatedExposure: number;
  exposureSharePct: number;
  whyPrioritised: string;
  monthlyWeather: MonthlyWeatherPoint[];
  originalAllocations: Record<ResourceId, DistrictResourceAllocation>;
  inventoryCheckedAllocations: Record<ResourceId, DistrictResourceAllocation>;
  originalTotals: {
    required: number;
    availableInventory: number;
    allocatedLocal: number;
    redistributed: number;
    allocated: number;
    unmet: number;
    coveragePct: number;
  };
  inventoryCheckedTotals: {
    required: number;
    availableInventory: number;
    allocatedLocal: number;
    redistributed: number;
    allocated: number;
    unmet: number;
    coveragePct: number;
  };
}

export interface SeasonConfig {
  id: SeasonId;
  label: string;
  shortLabel: string;
  eventFilter: WeatherEventType | 'All';
  tagline: string;
  description: string;
  heroImage: string;
  heroAlt: string;
  heroTextTone: 'dark' | 'light';
  accentHex: string;
  accentSoftHex: string;
  warmHex: string;
  weatherSummary: string;
  priorityResources: ResourceId[];
}

export interface AggregateResourceSummary {
  resourceId: ResourceId;
  name: string;
  unit: string;
  eventType: Exclude<WeatherEventType, 'Normal'>;
  required: number;
  availableInventory: number;
  allocatedLocal: number;
  redistributed: number;
  allocated: number;
  unmet: number;
  coveragePct: number;
}
