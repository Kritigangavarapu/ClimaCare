import React from 'react';
import { motion } from 'framer-motion';
import { ResourceId, SeasonId, WeatherEventType } from '../types/climate';

/**
 * Minimal geometric brand emblem for ClimaCare — layered sun, horizon, and drop motif.
 */
export function ClimaCareMark({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="16" cy="14" r="6" fill="currentColor" opacity="0.22" />
      <path
        d="M5 20.5C8.5 16.5 12.2 15.5 16 17.5C19.8 19.5 23.5 18.5 27 14.5"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M6.5 24.5C9.8 22 13 21.8 16 23.2C19 24.6 22.2 24.2 25.5 21.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.6"
      />
      <circle cx="16" cy="11" r="2.6" fill="currentColor" />
    </svg>
  );
}

/**
 * Bespoke editorial weather emblem for seasonal selector tabs & headers.
 */
export function SeasonIcon({ season, className = 'w-4 h-4' }: { season: SeasonId; className?: string }) {
  if (season === 'winter') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M10 5l2 2 2-2M10 19l2-2 2 2M5 10l2 2-2 2M19 10l-2 2 2 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (season === 'summer') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity="0.16" />
        <path
          d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (season === 'monsoon') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M6.8 14.5h10.8a3.4 3.4 0 0 0 .4-6.78 4.8 4.8 0 0 0-9.12-1.45A3.6 3.6 0 0 0 6.8 14.5Z"
          stroke="currentColor"
          strokeWidth="1.6"
          fill="currentColor"
          fillOpacity="0.14"
          strokeLinejoin="round"
        />
        <path d="M9 17.5l-1 3M13 17.5l-1 3M17 17.5l-1 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M3.8 12h16.4M12 3.5c2.2 2.4 3.4 5.3 3.4 8.5S14.2 18.1 12 20.5C9.8 18.1 8.6 15.2 8.6 12S9.8 5.9 12 3.5Z" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

/**
 * Weather event classification icon (custom vector, zero emojis).
 */
export function WeatherEventIcon({ event, className = 'w-4 h-4' }: { event: WeatherEventType; className?: string }) {
  if (event === 'Cold') return <SeasonIcon season="winter" className={className} />;
  if (event === 'Heat') return <SeasonIcon season="summer" className={className} />;
  if (event === 'Heavy Rainfall') return <SeasonIcon season="monsoon" className={className} />;
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.1" />
      <path d="M8.5 12h7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Editorial custom SVG illustration for each relief resource with an optional
 * animated fill ratio indicator (used in Resource Allocation and Impact Simulator).
 */
export function ResourceIllustration({
  resourceId,
  fillRatio = 0.2,
  secondaryFillRatio = 0,
  className = 'w-16 h-16',
}: {
  resourceId: ResourceId;
  fillRatio?: number;
  secondaryFillRatio?: number;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(1, fillRatio));
  const clampedAdded = Math.max(0, Math.min(1 - clamped, secondaryFillRatio));
  const fillColor =
    resourceId === 'blankets' || resourceId === 'warm_clothing' || resourceId === 'heating_support'
      ? '#2b6196'
      : resourceId === 'drinking_water' || resourceId === 'ors_packets' || resourceId === 'cooling_support'
      ? '#c85f2c'
      : '#196f5a';
  const addedColor = '#2ea37c';
  const softBg =
    resourceId === 'blankets' || resourceId === 'warm_clothing' || resourceId === 'heating_support'
      ? '#e6eef7'
      : resourceId === 'drinking_water' || resourceId === 'ors_packets' || resourceId === 'cooling_support'
      ? '#f7e9e0'
      : '#e1f0ec';

  const clipId = `res-clip-${resourceId}`;
  // Y coordinate for liquid fill (box height 56, from y=6 to y=62)
  const visibleHeight = Math.max(clamped > 0 ? 4 : 0, clamped * 44);
  const yBase = 54 - visibleHeight;
  const addedHeight = clampedAdded * 44;
  const yAdded = yBase - addedHeight;

  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          <rect x="6" y="6" width="52" height="52" rx="14" />
        </clipPath>
      </defs>

      {/* Soft backdrop */}
      <rect x="6" y="6" width="52" height="52" rx="14" fill={softBg} />

      {/* Animated fill level inside vessel */}
      <g clipPath={`url(#${clipId})`}>
        {clamped > 0 && (
          <motion.rect
            x="6"
            width="52"
            initial={{ y: 58, height: 0 }}
            animate={{ y: yBase, height: 60 - yBase }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            fill={fillColor}
            fillOpacity={0.2}
          />
        )}
        {clampedAdded > 0 && (
          <motion.rect
            x="6"
            width="52"
            initial={{ y: yBase, height: 0 }}
            animate={{ y: yAdded, height: addedHeight }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            fill={addedColor}
            fillOpacity={0.34}
          />
        )}
      </g>

      {/* Outer crisp hairline */}
      <rect x="6" y="6" width="52" height="52" rx="14" stroke={fillColor} strokeOpacity="0.24" strokeWidth="1.2" />

      {/* Resource-specific crafted linework */}
      {resourceId === 'blankets' && (
        <g stroke={fillColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 24h28a4 4 0 0 1 0 8H18a4 4 0 0 1 0-8Z" fill="#ffffff" fillOpacity="0.82" />
          <path d="M18 32h28a4 4 0 0 1 0 8H18a4 4 0 0 1 0-8Z" fill="#ffffff" fillOpacity="0.58" />
          <path d="M22 40v4M28 40v4M36 40v4M42 40v4" strokeWidth="1.6" />
          <path d="M23 28h18" strokeOpacity="0.45" strokeWidth="1.5" />
        </g>
      )}

      {resourceId === 'warm_clothing' && (
        <g stroke={fillColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M25 18l7 4 7-4 6 5-3 7-4-2v18H26V28l-4 2-3-7 6-5Z"
            fill="#ffffff"
            fillOpacity="0.82"
          />
          <path d="M32 22v24" strokeOpacity="0.45" strokeWidth="1.5" />
          <path d="M28 18c1.3 2 6.7 2 8 0" />
        </g>
      )}

      {resourceId === 'heating_support' && (
        <g stroke={fillColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M32 16c3 5 9 8.2 9 15a9 9 0 0 1-18 0c0-4.2 2.2-7.8 4.4-10.2 0 2.5 1.3 3.7 2.4 3.7-.2-2.8.5-5.6 2.2-8.5Z"
            fill="#ffffff"
            fillOpacity="0.85"
          />
          <path d="M22 46h20" />
          <path d="M26 42h12" strokeOpacity="0.5" />
        </g>
      )}

      {resourceId === 'drinking_water' && (
        <g stroke={fillColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M32 15c-6.5 8.5-11 14-11 20.5a11 11 0 0 0 22 0C43 29 38.5 23.5 32 15Z"
            fill="#ffffff"
            fillOpacity="0.84"
          />
          <path d="M27.5 35.5a5 5 0 0 0 4.5 4.5" strokeOpacity="0.55" strokeWidth="1.7" />
        </g>
      )}

      {resourceId === 'ors_packets' && (
        <g stroke={fillColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="20" y="16" width="24" height="32" rx="4" fill="#ffffff" fillOpacity="0.85" />
          <path d="M20 22h24M20 42h24" strokeOpacity="0.4" strokeWidth="1.5" />
          <path d="M32 27v10M27 32h10" strokeWidth="2.2" />
        </g>
      )}

      {resourceId === 'cooling_support' && (
        <g stroke={fillColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="32" cy="32" r="13" fill="#ffffff" fillOpacity="0.82" />
          <circle cx="32" cy="32" r="2.6" fill={fillColor} />
          <path d="M32 29.4c-1-4.8 1.5-8.4 4.5-6.9 1.6.8 1 4.2-2.2 7" />
          <path d="M34.6 32c4.8-1 8.4 1.5 6.9 4.5-.8 1.6-4.2 1-7-2.2" />
          <path d="M32 34.6c1 4.8-1.5 8.4-4.5 6.9-1.6-.8-1-4.2 2.2-7" />
          <path d="M29.4 32c-4.8 1-8.4-1.5-6.9-4.5.8-1.6 4.2-1 7 2.2" />
        </g>
      )}

      {resourceId === 'emergency_supplies' && (
        <g stroke={fillColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="17" y="23" width="30" height="23" rx="4" fill="#ffffff" fillOpacity="0.84" />
          <path d="M26 23v-3a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v3" />
          <path d="M32 29v11M26.5 34.5h11" strokeWidth="2.2" />
        </g>
      )}

      {resourceId === 'shelter_support' && (
        <g stroke={fillColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 34l17-15 17 15" fill="#ffffff" fillOpacity="0.85" />
          <path d="M20 31v15h24V31" fill="#ffffff" fillOpacity="0.55" />
          <path d="M29 46v-8h6v8" />
        </g>
      )}

      {resourceId === 'rain_protection' && (
        <g stroke={fillColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M16 32a16 16 0 0 1 32 0c-3.5-2.2-6.5-2.2-10 0-3-2.2-6-2.2-12 0-3.5-2.2-6.5-2.2-10 0Z"
            fill="#ffffff"
            fillOpacity="0.85"
          />
          <path d="M32 32v11.5a3.5 3.5 0 0 1-7 0" />
          <path d="M32 16v-2" />
        </g>
      )}
    </svg>
  );
}
