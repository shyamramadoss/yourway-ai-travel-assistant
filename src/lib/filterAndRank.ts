import {
  DestinationCard,
  FamilyContextState,
  Suitability,
} from '@/types/travel';

export interface RankedStay {
  stay: DestinationCard;
  score: number;
  whyItFitsBadge: string;
  seasonalNote?: string | null;
  seasonalWarning?: boolean;
}

export interface SeasonalFit {
  adjustment: number;
  note: string | null;
  isWarning: boolean;
}

const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function isNortheastMonsoonDestination(destination: string): boolean {
  const lower = destination.toLowerCase();
  return lower.includes('pondicherry') || lower.includes('mahabalipuram');
}

export function evaluateSeasonalFit(
  stay: DestinationCard,
  travelMonth?: number | null
): SeasonalFit {
  // Never assume a travel month if none is provided
  if (!travelMonth || travelMonth < 1 || travelMonth > 12) {
    return { adjustment: 0, note: null, isWarning: false };
  }

  const seasonal = stay.seasonal;
  // Never fabricate seasonal facts when metadata is absent
  if (!seasonal) {
    return { adjustment: 0, note: null, isWarning: false };
  }

  const monthName = MONTH_LABELS[travelMonth - 1];
  const isSummer = travelMonth >= 3 && travelMonth <= 5;
  const isMonsoon = isNortheastMonsoonDestination(stay.destination)
    ? travelMonth >= 10 && travelMonth <= 12
    : travelMonth >= 6 && travelMonth <= 9;

  if (isMonsoon && seasonal.monsoonSuitability !== 'unknown') {
    if (seasonal.monsoonSuitability === 'avoid') {
      return {
        adjustment: -22,
        note: `Seasonal advisory (${monthName}): heavy monsoon / road risk`,
        isWarning: true,
      };
    }
    if (seasonal.monsoonSuitability === 'caution') {
      return {
        adjustment: -10,
        note: `Seasonal advisory (${monthName}): monsoon caution`,
        isWarning: true,
      };
    }
    if (seasonal.monsoonSuitability === 'ideal') {
      return {
        adjustment: 8,
        note: `Good in ${monthName}`,
        isWarning: false,
      };
    }
  }

  if (isSummer && seasonal.summerSuitability !== 'unknown') {
    if (seasonal.summerSuitability === 'avoid') {
      return {
        adjustment: -16,
        note: `Seasonal advisory (${monthName}): peak heat`,
        isWarning: true,
      };
    }
    if (seasonal.summerSuitability === 'caution') {
      return {
        adjustment: -8,
        note: `Seasonal advisory (${monthName}): hot & humid`,
        isWarning: true,
      };
    }
    if (seasonal.summerSuitability === 'ideal') {
      return {
        adjustment: 10,
        note: `Ideal in ${monthName}`,
        isWarning: false,
      };
    }
  }

  if (
    Array.isArray(seasonal.bestVisitingMonths) &&
    seasonal.bestVisitingMonths.includes(travelMonth)
  ) {
    return {
      adjustment: 12,
      note: `Peak season in ${monthName}`,
      isWarning: false,
    };
  }

  return { adjustment: 0, note: null, isWarning: false };
}

function clampWeight(value: number, max = 10): number {
  return Math.max(-max, Math.min(max, value));
}

export interface FilterResult {
  stays: RankedStay[];
  blockingConstraints: string[];
}

export function passesDealbreakers(
  suitability: Suitability,
  driveTimeHours: number,
  dealbreakers: FamilyContextState['dealbreakers']
): boolean {
  if (driveTimeHours > dealbreakers.maxDriveHours) return false;

  if (dealbreakers.noStairs && suitability.stairsAndLift === 'Stairs required') {
    return false;
  }

  if (
    dealbreakers.fencedPool &&
    suitability.poolSafety !== 'Fenced' &&
    suitability.poolSafety !== 'Shallow section'
  ) {
    return false;
  }

  if (dealbreakers.noGhats && suitability.ghatRoads !== 'Flat highway') {
    return false;
  }

  if (
    dealbreakers.pureVeg &&
    suitability.kitchenFood !== 'Pure veg' &&
    suitability.kitchenFood !== 'Separate veg kitchen'
  ) {
    return false;
  }

  return true;
}

export function parseNightlyEstimate(nightlyEstimate: string): number | null {
  const match = nightlyEstimate.replace(/,/g, '').match(/(\d+)/);
  return match ? Number(match[1]) : null;
}

function matchesBudgetTier(
  stayTier: DestinationCard['priceTier'],
  targetTier: NonNullable<FamilyContextState['budgetTier']>
): boolean {
  if (targetTier === 'budget') return stayTier === 'budget';
  if (targetTier === 'mid') return stayTier === 'budget' || stayTier === 'mid';
  return stayTier === 'premium';
}

export function buildWhyItFitsBadge(
  stay: DestinationCard,
  context: FamilyContextState
): string {
  const parts: string[] = [];

  const roadLabel =
    stay.suitability.ghatRoads === 'Flat highway'
      ? 'flat highway'
      : stay.suitability.ghatRoads.toLowerCase();
  parts.push(`${stay.driveTimeHours}h ${roadLabel}`);

  if (stay.suitability.stairsAndLift === 'Ground floor') {
    parts.push('Ground-floor rooms');
  } else if (stay.suitability.stairsAndLift === 'Lift to all floors') {
    parts.push('Lift access');
  }

  if (stay.suitability.poolSafety === 'Fenced') {
    parts.push('Fenced pool');
  } else if (stay.suitability.poolSafety === 'Shallow section') {
    parts.push('Shallow kids’ pool');
  }

  if (stay.suitability.kitchenFood === 'Pure veg') {
    parts.push('Pure-veg');
  } else if (stay.suitability.kitchenFood === 'Separate veg kitchen') {
    parts.push('Separate veg kitchen');
  }

  const seasonalFit = evaluateSeasonalFit(stay, context.travelMonth);
  if (seasonalFit.note && parts.length < 4) {
    parts.push(seasonalFit.note);
  } else if (context.tripDays && context.tripDays > 1 && parts.length < 4) {
    const nightly = parseNightlyEstimate(stay.nightlyEstimate);
    if (nightly) {
      const nights = Math.max(1, context.tripDays - 1);
      parts.push(`~₹${(nightly * nights).toLocaleString('en-IN')} est. (${nights}n)`);
    }
  } else if (context.householdGroups.includes('elders') && parts.length < 4) {
    parts.push(stay.suitability.nearestMedical);
  }

  return parts.slice(0, 4).join(' • ');
}

export function filterAndRankStays(
  allStays: DestinationCard[],
  context: FamilyContextState
): FilterResult {
  const {
    dealbreakers,
    vibes,
    budgetTier,
    householdGroups,
    likedIds = [],
    preferredDestinations = [],
    rejectedIds,
    tooFarIds,
    tripDays,
    maxTotalBudget,
    filterByVibes = false,
    filterByBudget = false,
    filterByDestinations = false,
    travelMonth = null,
    preferenceProfile,
  } = context;

  const nights = tripDays ? Math.max(1, tripDays - 1) : 2;

  const eligible = allStays.filter((stay) => {
    if (rejectedIds.includes(stay.id)) return false;
    if (tooFarIds.includes(stay.id)) return false;
    if (!passesDealbreakers(stay.suitability, stay.driveTimeHours, dealbreakers)) {
      return false;
    }

    if (filterByDestinations && preferredDestinations.length > 0) {
      const destMatches = preferredDestinations.some(
        (dest) =>
          stay.destination.toLowerCase().includes(dest.toLowerCase()) ||
          stay.name.toLowerCase().includes(dest.toLowerCase())
      );
      if (!destMatches) return false;
    }

    if (filterByVibes && vibes.length > 0) {
      const vibeMatches = stay.vibes.some((v) => vibes.includes(v));
      if (!vibeMatches) return false;
    }

    if (filterByBudget) {
      if (maxTotalBudget && maxTotalBudget > 0) {
        const nightly = parseNightlyEstimate(stay.nightlyEstimate);
        if (nightly !== null && nightly * nights > maxTotalBudget) {
          return false;
        }
      } else if (budgetTier && !matchesBudgetTier(stay.priceTier, budgetTier)) {
        return false;
      }
    }

    return true;
  });

  const maxTooFarDrive = tooFarIds.length
    ? Math.min(
        ...allStays
          .filter((s) => tooFarIds.includes(s.id))
          .map((s) => s.driveTimeHours)
      )
    : Infinity;

  const ranked = eligible
    .map((stay) => {
      let score = 50;

      // Vibe alignment
      const matchingVibes = stay.vibes.filter((v) => vibes.includes(v)).length;
      score += matchingVibes * 18;

      // Budget alignment
      if (budgetTier && stay.priceTier === budgetTier) {
        score += 14;
      }
      if (maxTotalBudget && maxTotalBudget > 0) {
        const nightly = parseNightlyEstimate(stay.nightlyEstimate);
        if (nightly !== null && nightly * nights <= maxTotalBudget) {
          score += 16;
        }
      }

      // Household alignment
      const matchingGroups = stay.idealFor.filter((g) =>
        householdGroups.includes(g)
      ).length;
      score += matchingGroups * 5;

      // Positive feedback & destination preference boosts (never bypasses hard filters)
      // Keep direct liked-stay boost modest to avoid repeatedly pinning the same stay.
      if (likedIds.includes(stay.id)) {
        score += 6;
      }
      if (
        preferredDestinations.some((dest) =>
          stay.destination.toLowerCase().includes(dest.toLowerCase())
        )
      ) {
        score += 16;
      }

      // Learned preference profile (soft, clamped, subordinate to current explicit intent)
      if (preferenceProfile) {
        // Only apply learned vibe weights when the user hasn't explicitly filtered by new vibes
        if (!filterByVibes && preferenceProfile.vibeWeights) {
          const learnedVibeBoost = stay.vibes.reduce(
            (sum, v) => sum + (preferenceProfile.vibeWeights[v] ?? 0),
            0
          );
          score += clampWeight(learnedVibeBoost * 1.5, 9);
        }

        // Only apply learned budget weight when user hasn't explicitly set a budget filter
        if (!filterByBudget && !budgetTier && preferenceProfile.budgetWeights) {
          const learnedBudget = preferenceProfile.budgetWeights[stay.priceTier] ?? 0;
          score += clampWeight(learnedBudget * 1.5, 6);
        }

        // Only apply learned destination weight when user hasn't requested specific destinations
        if (!filterByDestinations && preferenceProfile.destinationWeights) {
          const learnedDest = preferenceProfile.destinationWeights[stay.destination] ?? 0;
          score += clampWeight(learnedDest * 1.5, 6);
        }
      }

      // Seasonal suitability adjustment (never bypasses hard safety dealbreakers)
      const seasonalFit = evaluateSeasonalFit(stay, travelMonth);
      score += seasonalFit.adjustment;

      // Shorter drive bonus if user marked anything "Too far"
      const effectiveTooFarCount = preferenceProfile?.tooFarCount ?? tooFarIds.length;
      if (stay.driveTimeHours < maxTooFarDrive || effectiveTooFarCount > 0) {
        score += Math.max(0, (7 - stay.driveTimeHours) * (effectiveTooFarCount > 0 ? 2.5 : 0));
      }

      // Slight preference for fenced pool + paved road
      if (stay.suitability.poolSafety === 'Fenced') score += 4;
      if (stay.suitability.lastMileRoad === 'Paved & lit') score += 3;

      return {
        stay,
        score,
        whyItFitsBadge: buildWhyItFitsBadge(stay, context),
        seasonalNote: seasonalFit.note,
        seasonalWarning: seasonalFit.isWarning,
      };
    })
    .sort((a, b) => b.score - a.score);

  const blockingConstraints: string[] = [];
  if (ranked.length === 0) {
    if (dealbreakers.maxDriveHours < 7) {
      blockingConstraints.push(`drive time ≤ ${dealbreakers.maxDriveHours} hrs`);
    }
    if (dealbreakers.noGhats) blockingConstraints.push('no ghat roads');
    if (dealbreakers.fencedPool) blockingConstraints.push('fenced/shallow pool');
    if (dealbreakers.noStairs) blockingConstraints.push('no stairs / lift');
    if (dealbreakers.pureVeg) blockingConstraints.push('pure-veg kitchen');
    if (filterByDestinations && preferredDestinations.length > 0) {
      blockingConstraints.push(`destination: ${preferredDestinations.join(', ')}`);
    }
    if (filterByVibes && vibes.length > 0) {
      blockingConstraints.push(`vibe: ${vibes.join(', ')}`);
    }
    if (filterByBudget) {
      if (maxTotalBudget && maxTotalBudget > 0) {
        blockingConstraints.push(
          `budget ≤ ₹${maxTotalBudget.toLocaleString('en-IN')} (${nights}n est.)`
        );
      } else if (budgetTier) {
        blockingConstraints.push(`budget tier: ${budgetTier}`);
      }
    }
  }

  return { stays: ranked, blockingConstraints };
}
