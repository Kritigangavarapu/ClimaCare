import React, { useEffect, useMemo, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import {
  AllocationScenario,
  DistrictRecord,
  ResourceId,
  SeasonId,
} from './types/climate';
import { computeSummaryMetrics, DISTRICTS_DATA } from './data/climateData';
import { loadWinterAidDistricts } from './data/winterAidApi';
import { SEASON_CONFIGS } from './data/seasons';
import { applyCustomCsvOverlay } from './utils/csvHelpers';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { StoryFlow } from './components/StoryFlow';
import { IndiaMapSection } from './components/IndiaMapSection';
import { DistrictDrawer } from './components/DistrictDrawer';
import { ResourceAllocationSection } from './components/ResourceAllocationSection';
import { ImpactSimulatorSection } from './components/ImpactSimulatorSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { Footer } from './components/Footer';

const SECTION_IDS = ['overview', 'explore', 'resources', 'simulator', 'how-it-works', 'about'];

export default function App() {
  const [season, setSeason] = useState<SeasonId>('all');
  const [scenario, setScenario] = useState<AllocationScenario>('original');
  const [districts, setDistricts] = useState<DistrictRecord[]>(DISTRICTS_DATA);
  const [baseDistricts, setBaseDistricts] = useState<DistrictRecord[]>(DISTRICTS_DATA);
  const [hasCustomCsv, setHasCustomCsv] = useState(false);
  const [csvNotice, setCsvNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [apiStatus, setApiStatus] = useState<{
    state: 'loading' | 'connected' | 'offline';
    message: string;
  }>({
    state: 'loading',
    message: 'Connecting to the WinterAid backend…',
  });

  const [focusedState, setFocusedState] = useState<string | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<DistrictRecord | null>(null);

  const [simDistrictId, setSimDistrictId] = useState<string | null>(null);
  const [simResourceId, setSimResourceId] = useState<ResourceId | null>(null);

  const [activeNav, setActiveNav] = useState<string>('overview');

  // Dynamically apply active seasonal theme palette to root element
  useEffect(() => {
    document.documentElement.setAttribute('data-season', season);
  }, [season]);

  useEffect(() => {
    let active = true;
    loadWinterAidDistricts()
      .then(({ districts: liveDistricts, mappedDistricts }) => {
        if (!active) return;
        setBaseDistricts(liveDistricts);
        setDistricts(liveDistricts);
        setApiStatus({
          state: 'connected',
          message: `Live WinterAid data · ${liveDistricts.length} districts · ${mappedDistricts} matched to the bundled map boundaries.`,
        });
      })
      .catch((error: unknown) => {
        if (!active) return;
        const detail = error instanceof Error ? error.message : 'Unknown connection error.';
        setApiStatus({
          state: 'offline',
          message: `WinterAid API unavailable (${detail}). Showing the bundled demo dataset.`,
        });
      });

    return () => {
      active = false;
    };
  }, []);

  // Subtle scroll-spy updating top bar underline
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          const id = visible[0].target.id;
          setActiveNav(id === 'how-it-works' ? 'about' : id);
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] }
    );

    SECTION_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const navigateToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setActiveNav(id === 'how-it-works' ? 'about' : id);
  };

  const seasonEventFilter = SEASON_CONFIGS[season].eventFilter;

  const seasonFilteredDistricts = useMemo(() => {
    if (seasonEventFilter === 'All') return districts;
    return districts.filter((d) => d.eventType === seasonEventFilter);
  }, [districts, seasonEventFilter]);

  const storyMetrics = useMemo(
    () => computeSummaryMetrics(seasonFilteredDistricts, scenario),
    [seasonFilteredDistricts, scenario]
  );

  const handleImportCsv = async (file: File) => {
    const result = await applyCustomCsvOverlay(file, baseDistricts);
    if (result.error) {
      setCsvNotice({ type: 'error', message: result.error });
      return;
    }
    setDistricts(result.districts);
    setHasCustomCsv(true);
    setCsvNotice({
      type: 'success',
      message: `Loaded custom CSV: matched ${result.matchedCount} of ${DISTRICTS_DATA.length} districts.`,
    });
  };

  const handleResetCsv = () => {
    setDistricts(baseDistricts);
    setHasCustomCsv(false);
    setSelectedDistrict(null);
    setCsvNotice({
      type: 'success',
      message: 'Restored the original district data.',
    });
  };

  const handleSimulateDistrict = (districtId: string, resourceId?: ResourceId) => {
    setSimDistrictId(districtId);
    if (resourceId) setSimResourceId(resourceId);
    navigateToSection('simulator');
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[var(--season-bg)] text-[var(--season-ink)] transition-colors duration-300">
        <Navbar activeSection={activeNav} onNavigate={navigateToSection} />

        <main className="flex-1">
          <div
            role="status"
            className={`px-5 py-2 text-center text-xs ${
              apiStatus.state === 'connected'
                ? 'bg-emerald-50 text-emerald-800'
                : apiStatus.state === 'offline'
                ? 'bg-amber-50 text-amber-900'
                : 'bg-slate-50 text-slate-600'
            }`}
          >
            {apiStatus.message}
          </div>
          <HeroSection
            season={season}
            onSeasonChange={setSeason}
            onExploreMap={() => navigateToSection('explore')}
            onSeeHowItWorks={() => navigateToSection('how-it-works')}
            seasonDistrictCount={seasonFilteredDistricts.length}
          />

          <StoryFlow
            season={season}
            scenario={scenario}
            metrics={storyMetrics}
            onJumpToSection={navigateToSection}
          />

          <IndiaMapSection
            districts={districts}
            season={season}
            scenario={scenario}
            selectedDistrictId={selectedDistrict?.id || null}
            onSelectDistrict={setSelectedDistrict}
            focusedState={focusedState}
            onFocusState={setFocusedState}
          />

          <ResourceAllocationSection
            districts={districts}
            season={season}
            scenario={scenario}
            onScenarioChange={setScenario}
            onImportCsv={handleImportCsv}
            csvNotice={csvNotice}
            hasCustomCsv={hasCustomCsv}
            onResetCsv={handleResetCsv}
            onOpenDistrict={setSelectedDistrict}
          />

          <ImpactSimulatorSection
            districts={districts}
            scenario={scenario}
            initialDistrictId={simDistrictId}
            initialResourceId={simResourceId}
          />

          <HowItWorksSection />
        </main>

        <Footer onNavigate={navigateToSection} />

        <DistrictDrawer
          district={selectedDistrict}
          scenario={scenario}
          onClose={() => setSelectedDistrict(null)}
          onSimulateDistrict={handleSimulateDistrict}
        />
      </div>
    </MotionConfig>
  );
}
