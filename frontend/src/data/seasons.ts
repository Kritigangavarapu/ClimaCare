import { ResourceDefinition, ResourceId, SeasonConfig, SeasonId, WeatherEventType } from '../types/climate';

export const ORIGINAL_BACKEND_TOTALS = {
  baselinePeriod: '1981–2023',
  evaluationYear: 2024,
  districtsAssessed: 726,
  populationMatchedPct: 87.2,
  populationMatchedCount: 633,
  required: 4_475_437_185,
  allocated: 9_471_619,
  unmet: 4_465_965_566,
  coveragePct: 0.21,
} as const;

export const RESOURCE_DEFINITIONS: ResourceDefinition[] = [
  // Winter / Cold
  {
    id: 'blankets',
    name: 'Blankets',
    unit: 'pieces',
    unitSingular: 'piece',
    eventType: 'Cold',
    season: 'winter',
    description: 'Thermal wool and fleece blankets for severe cold nights and low-temperature anomalies.',
    perExposedRatio: 0.65,
    syntheticNationalStock: 1_250_000,
    inventoryCheckedNationalStock: 1_040_000,
  },
  {
    id: 'warm_clothing',
    name: 'Warm Clothing',
    unit: 'sets',
    unitSingular: 'set',
    eventType: 'Cold',
    season: 'winter',
    description: 'Layered winter clothing kits sized for outdoor workers, children, and elderly residents.',
    perExposedRatio: 0.42,
    syntheticNationalStock: 780_000,
    inventoryCheckedNationalStock: 690_000,
  },
  {
    id: 'heating_support',
    name: 'Heating Support',
    unit: 'kits',
    unitSingular: 'kit',
    eventType: 'Cold',
    season: 'winter',
    description: 'Safe community heating kits and insulated shelter liners for sub-normal winter spells.',
    perExposedRatio: 0.14,
    syntheticNationalStock: 215_000,
    inventoryCheckedNationalStock: 185_000,
  },
  // Summer / Heat
  {
    id: 'drinking_water',
    name: 'Drinking Water',
    unit: 'litres',
    unitSingular: 'litre',
    eventType: 'Heat',
    season: 'summer',
    description: 'Clean potable hydration volume estimated per exposed resident during heatwave conditions.',
    perExposedRatio: 18.0,
    syntheticNationalStock: 4_120_000,
    inventoryCheckedNationalStock: 3_680_000,
  },
  {
    id: 'ors_packets',
    name: 'ORS Packets',
    unit: 'packets',
    unitSingular: 'packet',
    eventType: 'Heat',
    season: 'summer',
    description: 'Oral rehydration salt packets supporting heat-stress prevention across primary clinics.',
    perExposedRatio: 2.2,
    syntheticNationalStock: 1_480_000,
    inventoryCheckedNationalStock: 1_240_000,
  },
  {
    id: 'cooling_support',
    name: 'Cooling Support',
    unit: 'kits',
    unitSingular: 'kit',
    eventType: 'Heat',
    season: 'summer',
    description: 'Evaporative cooling kits, shade canopies, and heat-relief station packs.',
    perExposedRatio: 0.18,
    syntheticNationalStock: 265_000,
    inventoryCheckedNationalStock: 220_000,
  },
  // Monsoon / Heavy Rainfall
  {
    id: 'emergency_supplies',
    name: 'Emergency Supplies',
    unit: 'kits',
    unitSingular: 'kit',
    eventType: 'Heavy Rainfall',
    season: 'monsoon',
    description: 'Waterproof essential family packs with dry provisions, torches, and hygiene basics.',
    perExposedRatio: 0.45,
    syntheticNationalStock: 615_000,
    inventoryCheckedNationalStock: 530_000,
  },
  {
    id: 'shelter_support',
    name: 'Shelter Support',
    unit: 'tarpaulins',
    unitSingular: 'tarpaulin',
    eventType: 'Heavy Rainfall',
    season: 'monsoon',
    description: 'Reinforced weatherproof tarpaulins and temporary roofing materials for heavy rainfall belts.',
    perExposedRatio: 0.28,
    syntheticNationalStock: 390_000,
    inventoryCheckedNationalStock: 335_000,
  },
  {
    id: 'rain_protection',
    name: 'Rain Protection',
    unit: 'kits',
    unitSingular: 'kit',
    eventType: 'Heavy Rainfall',
    season: 'monsoon',
    description: 'Ponchos, waterproof footwear, and dry storage pouches for waterlogged corridors.',
    perExposedRatio: 0.55,
    syntheticNationalStock: 356_619,
    inventoryCheckedNationalStock: 305_000,
  },
];

export const RESOURCE_MAP: Record<ResourceId, ResourceDefinition> = RESOURCE_DEFINITIONS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ResourceId, ResourceDefinition>
);

export const SEASON_CONFIGS: Record<SeasonId, SeasonConfig> = {
  all: {
    id: 'all',
    label: 'All Seasons',
    shortLabel: 'All',
    eventFilter: 'All',
    tagline: 'National overview across every evaluated weather event in 2024.',
    description:
      'Explore all 726 Indian districts classified against the 1981–2023 historical baseline across Cold, Heat, Heavy Rainfall, and Normal conditions.',
    heroImage: '/src/assets/images/season_all_landscape_1797767565767.jpg',
    heroAlt:
      'Panoramic illustrated landscape blending Himalayan snow peaks, sunlit valleys, green hills, and gentle monsoon rain',
    heroTextTone: 'dark',
    accentHex: '#1d5c57',
    accentSoftHex: '#e2eeeb',
    warmHex: '#c77d3e',
    weatherSummary: 'Cold · Heat · Heavy Rainfall · Normal',
    priorityResources: [
      'drinking_water',
      'ors_packets',
      'blankets',
      'warm_clothing',
      'rain_protection',
      'emergency_supplies',
      'shelter_support',
      'cooling_support',
      'heating_support',
    ],
  },
  winter: {
    id: 'winter',
    label: 'Winter',
    shortLabel: 'Winter',
    eventFilter: 'Cold',
    tagline: 'Cold anomaly assessment across northern, Himalayan, and plateau belts.',
    description:
      'Highlights districts experiencing significant negative temperature anomalies in 2024 and prioritises blankets, warm clothing, and heating support.',
    heroImage: '/src/assets/images/season_winter_landscape_1797767565727.jpg',
    heroAlt:
      'Illustrated snow-covered Himalayan mountains with layered pine trees and gentle snowfall at dusk',
    heroTextTone: 'light',
    accentHex: '#224d7a',
    accentSoftHex: '#e0eaf5',
    warmHex: '#4d86b8',
    weatherSummary: 'Cold wave & sub-normal temperature events',
    priorityResources: ['blankets', 'warm_clothing', 'heating_support'],
  },
  summer: {
    id: 'summer',
    label: 'Summer',
    shortLabel: 'Summer',
    eventFilter: 'Heat',
    tagline: 'Extreme heat exposure across arid, central, and interior corridors.',
    description:
      'Focuses on districts facing elevated heat anomalies relative to 1981–2023 normals, mapping demand for drinking water, ORS packets, and cooling support.',
    heroImage: '/src/assets/images/season_summer_landscape_1797767565002.jpg',
    heroAlt:
      'Illustrated golden sunlit Indian terraced hills under warm amber sky and gentle heat haze',
    heroTextTone: 'dark',
    accentHex: '#a64b24',
    accentSoftHex: '#f5e5d8',
    warmHex: '#d4882a',
    weatherSummary: 'Heatwave & sustained high-temperature anomalies',
    priorityResources: ['drinking_water', 'ors_packets', 'cooling_support'],
  },
  monsoon: {
    id: 'monsoon',
    label: 'Monsoon',
    shortLabel: 'Monsoon',
    eventFilter: 'Heavy Rainfall',
    tagline: 'Heavy rainfall corridors along coastal ranges, basins, and the northeast.',
    description:
      'Identifies districts experiencing intense rainfall departures in 2024, tracking requirements for emergency supplies, shelter support, and rain protection.',
    heroImage: '/src/assets/images/season_monsoon_landscape_1797767567348.jpg',
    heroAlt:
      'Illustrated emerald Western Ghats mountains with misty teal clouds, winding river, and slanted rain',
    heroTextTone: 'dark',
    accentHex: '#145e4c',
    accentSoftHex: '#d9ebe5',
    warmHex: '#3f6f8a',
    weatherSummary: 'Heavy rainfall & excess precipitation spells',
    priorityResources: ['emergency_supplies', 'shelter_support', 'rain_protection'],
  },
};

export const SEASON_ORDER: SeasonId[] = ['all', 'winter', 'summer', 'monsoon'];

export const EVENT_COLORS: Record<WeatherEventType, { fill: string; stroke: string; text: string; bgSoft: string; label: string }> = {
  Cold: {
    fill: '#3b73a8',
    stroke: '#1e4268',
    text: '#1e4268',
    bgSoft: '#e4eef7',
    label: 'Cold',
  },
  Heat: {
    fill: '#cf6a35',
    stroke: '#8a3d17',
    text: '#8a3d17',
    bgSoft: '#f7e6dc',
    label: 'Heat',
  },
  'Heavy Rainfall': {
    fill: '#1e7864',
    stroke: '#0f473b',
    text: '#0f473b',
    bgSoft: '#dceee9',
    label: 'Heavy Rainfall',
  },
  Normal: {
    fill: '#cfd8d3',
    stroke: '#96a59e',
    text: '#46544f',
    bgSoft: '#edf1ee',
    label: 'Normal',
  },
};

export function formatInteger(value: number): string {
  return Math.round(value).toLocaleString('en-IN');
}

export function formatCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return Math.round(value).toString();
}

export function formatStandardNumber(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

export function formatPercent(value: number, decimals = 2): string {
  return `${value.toFixed(decimals)}%`;
}

export function eventToSeason(event: WeatherEventType): SeasonId {
  if (event === 'Cold') return 'winter';
  if (event === 'Heat') return 'summer';
  if (event === 'Heavy Rainfall') return 'monsoon';
  return 'all';
}

export function getResourcesForSeason(season: SeasonId): ResourceDefinition[] {
  if (season === 'all') return RESOURCE_DEFINITIONS;
  return RESOURCE_DEFINITIONS.filter((r) => r.season === season);
}

export function getResourcesForEvent(event: WeatherEventType): ResourceDefinition[] {
  if (event === 'Normal') return [];
  return RESOURCE_DEFINITIONS.filter((r) => r.eventType === event);
}
