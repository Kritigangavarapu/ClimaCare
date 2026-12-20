import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';

interface MethodologyStep {
  num: string;
  title: string;
  summary: string;
  formulaLabel: string;
  formula: string;
  note: string;
}

const STEPS: MethodologyStep[] = [
  {
    num: '01',
    title: 'Historical Weather',
    summary:
      'Forty-three years of district-level temperature and precipitation records (1981–2023) establish what normal seasonal weather looks like for every region of India.',
    formulaLabel: 'Baseline Climatology Mean & Spread',
    formula: 'μ_{d,m} = (1 / 43) Σ_{y=1981}^{2023} X_{d,m,y},   σ_{d,m} = std(X_{d,m,1981..2023})',
    note: 'Each district is compared strictly against its own climatology rather than a single national average.',
  },
  {
    num: '02',
    title: 'Anomaly Detection',
    summary:
      'Weather observations from the 2024 evaluation year are measured as standardized departures from each district’s historical seasonal baseline.',
    formulaLabel: 'Standardized Z-Score',
    formula: 'z_{d,m} = (X_{d,m,2024} − μ_{d,m}) / max(σ_{d,m}, ε)',
    note: 'HIGH risk starts at a 2σ departure; MEDIUM risk starts at 1σ (with rainfall thresholds on the positive side).',
  },
  {
    num: '03',
    title: 'Risk Classification',
    summary:
      'Districts are assigned to one of four clear categories—Cold, Heat, Heavy Rainfall, or Normal—based on their dominant extreme anomaly across 2024.',
    formulaLabel: 'Classification Thresholds',
    formula: 'HIGH: |z_T| ≥ 2 or z_P ≥ 2   |   MEDIUM: 1 ≤ |z_T| < 2 or 1 ≤ z_P < 2',
    note: 'Seasonal tabs in ClimaCare filter these 2024 event classifications without inventing monthly allocations.',
  },
  {
    num: '04',
    title: 'Population Exposure',
    summary:
      'District population records are joined to hazard classifications to estimate residents potentially exposed. Roughly 87.2% of districts match directly; unmatched districts report no population-based exposure estimate.',
    formulaLabel: 'Estimated Exposure Formula',
    formula: 'E_d = P_d × f_{exposure}(severity_d, event_d)',
    note: 'This figure represents estimated exposure—not confirmed casualties, injuries, or displacement counts.',
  },
  {
    num: '05',
    title: 'Resource Estimation',
    summary:
      'Hazard-specific relief requirements are calculated in their true physical units—such as litres of drinking water, ORS packets, blankets, sets of warm clothing, and shelter tarpaulins.',
    formulaLabel: 'Demand per Resource Category',
    formula: 'R_{d,r} = round(E_d × ratio_r)   for resources matching event_d',
    note: 'Total national modeled demand equals exactly 4,475,437,185 units across the 2024 assessment.',
  },
  {
    num: '06',
    title: 'Priority Scoring',
    summary:
      'Each district receives a priority score from its monthly risk assessments, with HIGH and MEDIUM classifications contributing greater weight than LOW.',
    formulaLabel: 'Monthly Risk Priority',
    formula: 'S_d = Σ_m Priority_{d,m};   Index_d = S_d / max(S) × 100',
    note: 'Higher scores indicate more frequent and/or severe monthly risk classifications.',
  },
  {
    num: '07',
    title: 'Resource Allocation',
    summary:
      'Recorded backend allocations are compared with a local-only simulation that consumes district inventory once and does not redistribute surplus.',
    formulaLabel: 'Two-Pass Allocation Rule',
    formula: 'A_{d,r} = min(R_{d,r}, Local_{d,r} + Redist_{d,r})',
    note: 'Original backend total allocated equals 9,471,619 units (0.21% weighted coverage).',
  },
  {
    num: '08',
    title: 'Unmet Need Identification',
    summary:
      'Subtracting allocated supply from estimated requirements reveals where gaps remain most severe—guiding planners, judges, and simulations without exaggerating coverage.',
    formulaLabel: 'Unmet Need & Weighted Coverage',
    formula: 'U_{d,r} = max(0, R_{d,r} − A_{d,r}),   Coverage = (Σ A / Σ R) × 100%',
    note: 'Original backend unmet total equals 4,465,965,566 units across all 726 districts.',
  },
];

export function HowItWorksSection() {
  const [openIndex, setOpenIndex] = useState<string | null>(null);

  return (
    <section id="how-it-works" className="max-w-7xl mx-auto px-5 md:px-8 py-16 md:py-24 border-t border-[var(--season-border)]">
      <div className="max-w-2xl mb-12">
        <p className="text-xs font-medium tracking-wide text-[var(--season-muted)] mb-2">
          Methodology · Transparent Pipeline
        </p>
        <h2
          className="text-3xl md:text-4xl font-medium tracking-tight text-[var(--season-ink)]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          How ClimaCare works
        </h2>
        <p className="text-sm md:text-base text-[var(--season-muted)] mt-3 leading-relaxed">
          An eight-step analytical workflow turning 43 years of historical weather into clear,
          defensible resource planning insights. Expand any step to inspect the underlying math.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-2">
        {STEPS.map((step) => {
          const isOpen = openIndex === step.num;
          return (
            <div
              key={step.num}
              className="py-5 border-b border-[var(--season-border)]"
            >
              <div className="flex items-start gap-4">
                <span className="text-xs font-mono text-[var(--season-accent)] pt-1 tabular-nums shrink-0">
                  {step.num}
                </span>
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-semibold text-[var(--season-ink)] mb-1.5">
                    {step.title}
                  </h3>
                  <p className="text-sm text-[var(--season-muted)] leading-relaxed">
                    {step.summary}
                  </p>

                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : step.num)}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--season-accent)] hover:underline cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <span>{isOpen ? 'Hide formula' : 'Show mathematical detail'}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>

                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-3 p-4 rounded-xl bg-[var(--season-surface)] border border-[var(--season-border)]">
                          <div className="text-[11px] font-medium text-[var(--season-muted)] mb-1.5">
                            {step.formulaLabel}
                          </div>
                          <code className="block text-xs font-mono text-[var(--season-ink)] leading-relaxed break-words">
                            {step.formula}
                          </code>
                          <p className="text-[11px] text-[var(--season-muted)] mt-2.5 leading-relaxed">
                            {step.note}
                          </p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
