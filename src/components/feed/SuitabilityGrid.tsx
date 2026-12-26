'use client';

import { Suitability } from '@/types/travel';
import {
  Accessibility,
  Car,
  Hospital,
  MapPin,
  Utensils,
  Waves,
} from 'lucide-react';

interface SuitabilityGridProps {
  suitability: Suitability;
  compact?: boolean;
}

function getTone(value: string): 'safe' | 'caution' | 'neutral' {
  const safeValues = [
    'Fenced',
    'Shallow section',
    'Ground floor',
    'Lift to all floors',
    'Flat highway',
    'Paved & lit',
    'Pure veg',
    'Separate veg kitchen',
  ];
  const cautionValues = [
    'Unfenced',
    'Stairs required',
    'Moderate curves',
    'Heavy ghats',
    'Unpaved stretch',
    'Isolated',
  ];
  if (safeValues.includes(value)) return 'safe';
  if (cautionValues.includes(value)) return 'caution';
  return 'neutral';
}

export function SuitabilityGrid({
  suitability,
  compact = false,
}: SuitabilityGridProps) {
  const items = [
    { label: 'Pool Safety', value: suitability.poolSafety, icon: Waves },
    {
      label: 'Stairs & Lift',
      value: suitability.stairsAndLift,
      icon: Accessibility,
    },
    { label: 'Ghat Roads', value: suitability.ghatRoads, icon: Car },
    { label: 'Last-Mile Road', value: suitability.lastMileRoad, icon: MapPin },
    { label: 'Medical Access', value: suitability.nearestMedical, icon: Hospital },
    { label: 'Kitchen / Food', value: suitability.kitchenFood, icon: Utensils },
  ];

  return (
    <div
      className={`grid grid-cols-2 gap-2.5 ${
        compact ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
      }`}
    >
      {items.map(({ label, value, icon: Icon }) => {
        const tone = getTone(value);
        const pillClass =
          tone === 'safe'
            ? 'bg-[#ebf5f0] text-[#246a4d]'
            : tone === 'caution'
            ? 'bg-[#fef6ec] text-[#a3540a]'
            : 'bg-[#f5f5f7] text-[#1d1d1f]';

        return (
          <div
            key={label}
            className="rounded-2xl border border-black/[0.06] bg-[#fbfbfd] p-3"
          >
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-[#6e6e73] uppercase">
              <Icon className="h-3.5 w-3.5 stroke-[1.75]" />
              <span>{label}</span>
            </div>
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium leading-tight ${pillClass}`}
            >
              {value}
            </span>
          </div>
        );
      })}
    </div>
  );
}
