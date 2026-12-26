import {
  DestinationCard,
  FamilyContextState,
  Suitability,
} from '@/types/travel';

export interface RankedStay {
  stay: DestinationCard;
  score: number;
  whyItFitsBadge: string;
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

  if (context.tripDays && context.tripDays > 1 && parts.length < 4) {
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
      if (likedIds.includes(stay.id)) {
        score += 12;
      }
      if (
        preferredDestinations.some((dest) =>
          stay.destination.toLowerCase().includes(dest.toLowerCase())
        )
      ) {
        score += 16;
      }

      // Shorter drive bonus if user marked anything "Too far"
      if (stay.driveTimeHours < maxTooFarDrive) {
        score += Math.max(0, (7 - stay.driveTimeHours) * 2.5);
      }

      // Slight preference for fenced pool + paved road
      if (stay.suitability.poolSafety === 'Fenced') score += 4;
      if (stay.suitability.lastMileRoad === 'Paved & lit') score += 3;

      return {
        stay,
        score,
        whyItFitsBadge: buildWhyItFitsBadge(stay, context),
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
