import Papa from 'papaparse';
import { AllocationScenario, DistrictRecord, ResourceId } from '../types/climate';
import { getDistrictTotals } from '../data/climateData';
import { RESOURCE_DEFINITIONS } from '../data/seasons';

export function exportDistrictsToCsv(
  districts: DistrictRecord[],
  scenario: AllocationScenario,
  filename = 'climacare-2024-allocation.csv'
): void {
  const rows = districts.map((d) => {
    const t = getDistrictTotals(d, scenario);
    return {
      district: d.name,
      state: d.state,
      dt_code: d.dtCode,
      st_code: d.stCode,
      event_classification: d.eventType,
      risk_severity: d.riskSeverity,
      priority_score: d.priorityScore,
      anomaly_z_score: d.anomalyZScore,
      population: d.population,
      population_matched: d.populationMatched ? 'Yes' : 'Fallback',
      estimated_exposure: d.estimatedExposure,
      scenario: scenario === 'original' ? 'Recorded Backend Allocation' : 'Local-Only Inventory Simulation',
      required_units: t.required,
      available_inventory: t.availableInventory,
      allocated_local: t.allocatedLocal,
      redistributed: t.redistributed,
      allocated_total: t.allocated,
      unmet_need: t.unmet,
      coverage_pct: t.coveragePct.toFixed(4),
    };
  });

  const csv = Papa.unparse(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface CsvImportResult {
  matchedCount: number;
  districts: DistrictRecord[];
  error?: string;
}

export function applyCustomCsvOverlay(
  file: File,
  baseDistricts: DistrictRecord[]
): Promise<CsvImportResult> {
  return new Promise((resolve) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (!results.data || results.data.length === 0) {
          resolve({ matchedCount: 0, districts: baseDistricts, error: 'CSV file appears to be empty.' });
          return;
        }

        const lookup = new Map<string, Record<string, string>>();
        for (const row of results.data) {
          const dName = (row.district || row.District || row.DISTRICT || '').trim().toLowerCase();
          const sName = (row.state || row.State || row.st_nm || row.STATE || '').trim().toLowerCase();
          if (dName) {
            lookup.set(sName ? `${sName}::${dName}` : dName, row);
            if (!lookup.has(dName)) lookup.set(dName, row);
          }
        }

        let matchedCount = 0;
        const updated = baseDistricts.map((d) => {
          const keyFull = `${d.state.toLowerCase()}::${d.name.toLowerCase()}`;
          const row = lookup.get(keyFull) || lookup.get(d.name.toLowerCase());
          if (!row) return d;

          matchedCount++;
          const num = (k: string[], fallback: number) => {
            for (const key of k) {
              const raw = row[key];
              if (raw !== undefined && raw !== '') {
                const parsed = Number(String(raw).replace(/,/g, ''));
                if (!Number.isNaN(parsed) && Number.isFinite(parsed)) return parsed;
              }
            }
            return fallback;
          };

          const req = num(['required_units', 'required', 'Required'], d.originalTotals.required);
          const alloc = num(['allocated_total', 'allocated', 'Allocated'], d.originalTotals.allocated);
          const unmet = Math.max(0, req - alloc);
          const local = num(['allocated_local', 'local_allocated'], Math.round(alloc * 0.65));
          const redist = Math.max(0, alloc - local);
          const exposure = num(['estimated_exposure', 'exposure', 'exposed'], d.estimatedExposure);
          const prio = num(['priority_score', 'priority'], d.priorityScore);

          // Scale resource allocations proportionally if totals changed
          const reqRatio = d.originalTotals.required > 0 ? req / d.originalTotals.required : 1;
          const allocRatio = d.originalTotals.allocated > 0 ? alloc / d.originalTotals.allocated : 1;

          const newOrigAlloc = { ...d.originalAllocations };
          for (const def of RESOURCE_DEFINITIONS) {
            const old = newOrigAlloc[def.id];
            if (old.required > 0) {
              const nReq = Math.round(old.required * reqRatio);
              const nAlloc = Math.min(nReq, Math.round(old.allocatedTotal * allocRatio));
              newOrigAlloc[def.id] = {
                ...old,
                required: nReq,
                allocatedTotal: nAlloc,
                allocatedLocal: Math.round(nAlloc * 0.65),
                redistributed: Math.max(0, nAlloc - Math.round(nAlloc * 0.65)),
                unmet: Math.max(0, nReq - nAlloc),
                coveragePct: nReq > 0 ? (nAlloc / nReq) * 100 : 0,
              };
            }
          }

          return {
            ...d,
            estimatedExposure: exposure,
            priorityScore: prio,
            originalAllocations: newOrigAlloc as Record<ResourceId, typeof d.originalAllocations[ResourceId]>,
            originalTotals: {
              ...d.originalTotals,
              required: req,
              allocated: alloc,
              allocatedLocal: local,
              redistributed: redist,
              unmet,
              coveragePct: req > 0 ? (alloc / req) * 100 : 0,
            },
          };
        });

        if (matchedCount === 0) {
          resolve({
            matchedCount: 0,
            districts: baseDistricts,
            error: 'No district names matched. Include a "district" column (and optionally "state").',
          });
          return;
        }

        resolve({ matchedCount, districts: updated });
      },
      error: (err) => {
        resolve({ matchedCount: 0, districts: baseDistricts, error: err.message });
      },
    });
  });
}
