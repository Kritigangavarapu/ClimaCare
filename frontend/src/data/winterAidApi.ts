import { DISTRICTS_DATA } from './climateData';
import type { DistrictRecord } from '../types/climate';

type BackendDistrict = Omit<DistrictRecord, 'id' | 'dtCode' | 'stCode'> & {
  district: string;
  districtKey: string;
  districtLabel: string;
  stateLabel: string;
};

interface BackendDistrictResponse {
  items: BackendDistrict[];
}

export interface WinterAidDistrictData {
  districts: DistrictRecord[];
  mappedDistricts: number;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

function normalizeName(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\band\b/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function normalizeState(value: string): string {
  return normalizeName(value).replace(/^nctof/, '');
}

function isBackendDistrictResponse(value: unknown): value is BackendDistrictResponse {
  if (!value || typeof value !== 'object' || !('items' in value)) return false;
  const items = (value as { items?: unknown }).items;
  return (
    Array.isArray(items) &&
    items.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        'districtKey' in item &&
        'districtLabel' in item &&
        'stateLabel' in item &&
        'monthlyWeather' in item &&
        'originalAllocations' in item &&
        'inventoryCheckedAllocations' in item
    )
  );
}

export async function loadWinterAidDistricts(): Promise<WinterAidDistrictData> {
  const response = await fetch(`${API_BASE_URL}/api/visualization/districts`);
  if (!response.ok) {
    throw new Error(`WinterAid API returned HTTP ${response.status}.`);
  }

  const payload: unknown = await response.json();
  if (!isBackendDistrictResponse(payload)) {
    throw new Error('WinterAid API returned an unexpected district data format.');
  }

  const geographyByPair = new Map<string, DistrictRecord>();
  const geographyStateNames = new Map<string, string>();
  for (const district of DISTRICTS_DATA) {
    const stateKey = normalizeState(district.state);
    const districtKey = `${stateKey}::${normalizeName(district.name)}`;
    geographyByPair.set(districtKey, district);
    geographyStateNames.set(stateKey, district.state);
  }

  let mappedDistricts = 0;
  const districts = payload.items.map((item) => {
    const stateKey = normalizeState(item.state);
    const geography = geographyByPair.get(`${stateKey}::${normalizeName(item.district)}`);
    if (geography) mappedDistricts += 1;

    return {
      ...item,
      id: geography?.id || `api:${item.districtKey}`,
      dtCode: geography?.dtCode || '',
      stCode: geography?.stCode || '',
      name: geography?.name || item.districtLabel,
      state: geography?.state || geographyStateNames.get(stateKey) || item.stateLabel,
    };
  });

  return { districts, mappedDistricts };
}
