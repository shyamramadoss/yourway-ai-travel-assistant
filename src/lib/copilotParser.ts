import {
  DestinationCard,
  FamilyContextState,
  HouseholdGroup,
  Vibe,
} from '@/types/travel';
import { filterAndRankStays, parseNightlyEstimate } from './filterAndRank';

export interface CoPilotResponse {
  updatedContext: FamilyContextState;
  explanation: string;
}

const DESTINATION_ALIASES: Array<{ match: RegExp; canonical: string }> = [
  { match: /\bkabini\b/i, canonical: 'Kabini' },
  { match: /\bbandipur\b/i, canonical: 'Kabini' },
  { match: /\bnandi\b/i, canonical: 'Nandi Foothills' },
  { match: /\bmysur?u\b|\bmysore\b/i, canonical: 'Mysuru' },
  { match: /\bpondicherry\b|\bpondy\b|\bpuducherry\b|\bauroville\b/i, canonical: 'Pondicherry' },
  { match: /\bmahabalipuram\b/i, canonical: 'Pondicherry Coast' },
  { match: /\bcoorg\b|\bkodagu\b|\bkushalnagar\b|\bmadikeri\b/i, canonical: 'Coorg' },
  { match: /\bchikmagalur\b|\bchikkamagaluru\b/i, canonical: 'Chikmagalur' },
  { match: /\bwayanad\b/i, canonical: 'Wayanad' },
  { match: /\bhassan\b|\bsakleshpur\b/i, canonical: 'Hassan Plains' },
];

function parseTotalBudgetInr(lower: string): number | null {
  const kMatch = lower.match(/(?:₹|rs\.?|inr|under|within|budget|below|max)?\s*(\d+(?:\.\d+)?)\s*k\b/);
  if (kMatch) {
    return Math.round(Number(kMatch[1]) * 1000);
  }
  const numMatch = lower.match(/(?:₹|rs\.?|inr|under|within|below|max|budget(?:\s+of|\s+is)?)\s*([\d,]{4,7})/);
  if (numMatch) {
    const val = Number(numMatch[1].replace(/,/g, ''));
    if (!Number.isNaN(val) && val >= 1000) return val;
  }
  return null;
}

const MONTH_PATTERNS: Array<{ match: RegExp; month: number; name: string }> = [
  { match: /\b(january|jan)\b/i, month: 1, name: 'January' },
  { match: /\b(february|feb)\b/i, month: 2, name: 'February' },
  { match: /\b(march|mar)\b/i, month: 3, name: 'March' },
  { match: /\b(april|apr)\b/i, month: 4, name: 'April' },
  { match: /\bmay\b/i, month: 5, name: 'May' },
  { match: /\b(june|jun)\b/i, month: 6, name: 'June' },
  { match: /\b(july|jul)\b/i, month: 7, name: 'July' },
  { match: /\b(august|aug)\b/i, month: 8, name: 'August' },
  { match: /\b(september|sept|sep)\b/i, month: 9, name: 'September' },
  { match: /\b(october|oct)\b/i, month: 10, name: 'October' },
  { match: /\b(november|nov)\b/i, month: 11, name: 'November' },
  { match: /\b(december|dec)\b/i, month: 12, name: 'December' },
];

function parseTravelMonth(query: string): { month: number; name: string } | null {
  for (const entry of MONTH_PATTERNS) {
    if (entry.match.test(query)) {
      return { month: entry.month, name: entry.name };
    }
  }
  return null;
}

function parseTripDays(lower: string): number | null {
  const dayMatch = lower.match(/(\d+)\s*[-\s]?\s*(?:day|days)\b/);
  if (dayMatch) return Number(dayMatch[1]);
  const nightMatch = lower.match(/(\d+)\s*[-\s]?\s*(?:night|nights)\b/);
  if (nightMatch) return Number(nightMatch[1]) + 1;
  if (lower.includes('weekend')) return 3;
  return null;
}

export function parseCoPilotQuery(
  query: string,
  currentContext: FamilyContextState,
  allStays: DestinationCard[]
): CoPilotResponse {
  const lower = query.toLowerCase();

  // Handle explicit clear/reset of soft AI filters (strict safety dealbreakers stay intact!)
  if (
    /\b(clear|reset|remove)\b.{0,20}\b(ai|filter|filters|preference|preferences|vibe|budget)\b/.test(
      lower
    ) ||
    /\bshow\s+all\b/.test(lower)
  ) {
    const clearedContext: FamilyContextState = {
      ...currentContext,
      vibes: [],
      budgetTier: null,
      tripDays: null,
      maxTotalBudget: null,
      preferredDestinations: [],
      travelMonth: null,
      filterByVibes: false,
      filterByBudget: false,
      filterByDestinations: false,
      lastIntentSummary: null,
    };
    const count = filterAndRankStays(allStays, clearedContext).stays.length;
    return {
      updatedContext: clearedContext,
      explanation: `Cleared AI soft filters while keeping your strict family safety dealbreakers intact. Showing ${count} verified match${count === 1 ? '' : 'es'}.`,
    };
  }

  const nextDealbreakers = { ...currentContext.dealbreakers };
  let nextVibes: Vibe[] = [...currentContext.vibes];
  let nextBudget = currentContext.budgetTier;
  let nextTripDays = currentContext.tripDays ?? null;
  let nextMaxTotalBudget = currentContext.maxTotalBudget ?? null;
  let nextTravelMonth = currentContext.travelMonth ?? null;
  let nextFilterByVibes = Boolean(currentContext.filterByVibes);
  let nextFilterByBudget = Boolean(currentContext.filterByBudget);
  let nextFilterByDestinations = Boolean(currentContext.filterByDestinations);
  let nextPreferredDestinations = [...currentContext.preferredDestinations];
  let nextHouseholds: HouseholdGroup[] = [...currentContext.householdGroups];

  const changes: string[] = [];
  const understoodNotes: string[] = [];

  // Emotional / mood context
  const wantsRest =
    /(burn(?:ed|t)?\s*out|stress(?:ed)?|exhaust(?:ed)?|tired|overwhelm(?:ed)?|peaceful|calm|relax(?:ing|ation)?|unwind|escape|quiet|serene|recharge|break|slow down|rest)/.test(
      lower
    );
  if (wantsRest) {
    understoodNotes.push('relaxation & peaceful escape');
  }

  // Trip context: companions & duration
  const isFamily = /\b(family|kids?|children|toddlers?|parents?|elders?|grandparents?|baby|stroller)\b/.test(
    lower
  );
  const isCouple =
    /(partner|couple|spouse|husband|wife|boyfriend|girlfriend|anniversary|romantic|honeymoon|just us|two of us)/.test(
      lower
    );

  if (/\b(toddler|baby|infant|stroller)\b/.test(lower) && !nextHouseholds.includes('toddlers')) {
    nextHouseholds = [...nextHouseholds, 'toddlers'];
    understoodNotes.push('toddlers');
  }
  if (/\b(elder|elders|elderly|senior|grandparent|parents?|knee)\b/.test(lower) && !nextHouseholds.includes('elders')) {
    nextHouseholds = [...nextHouseholds, 'elders'];
    understoodNotes.push('elders');
  }
  if (/\b(kids?|children)\b/.test(lower) && !nextHouseholds.includes('kids')) {
    nextHouseholds = [...nextHouseholds, 'kids'];
  }
  if (isFamily) {
    understoodNotes.push('family trip');
  } else if (isCouple) {
    understoodNotes.push('couple getaway');
  }

  const tripDays = parseTripDays(lower);
  if (tripDays) {
    nextTripDays = tripDays;
    understoodNotes.push(`${tripDays}-day trip`);
  }
  const nights = nextTripDays ? Math.max(1, nextTripDays - 1) : 2;

  const parsedMonth = parseTravelMonth(query);
  if (parsedMonth) {
    nextTravelMonth = parsedMonth.month;
    understoodNotes.push(`travel in ${parsedMonth.name}`);
    changes.push(`seasonal fit for ${parsedMonth.name}`);
  }

  // Hard family safety constraints (strictly tighten only)
  if (
    /(no|avoid|skip|without|hate|dislike|less|zero).{0,30}(ghat|hairpin|winding|steep|hilly|curves?)/.test(
      lower
    ) ||
    /(flat road|easy road|highway only|motion sickness)/.test(lower)
  ) {
    nextDealbreakers.noGhats = true;
    changes.push('flat highway routes only (no ghats)');
  }

  if (/\b(veg|vegetarian|jain)\b/.test(lower)) {
    nextDealbreakers.pureVeg = true;
    changes.push('pure-veg or separate veg kitchen');
  }

  if (
    /\b(fenced|gated|shallow|safe)\b.{0,20}\bpool\b/.test(lower) ||
    /\bpool\b.{0,20}\b(safe|fence|gate|kid|toddler|shallow)\b/.test(lower) ||
    /\b(toddler|pool|fenced)\b/.test(lower)
  ) {
    if (!/\bno\s+pool\b/.test(lower)) {
      nextDealbreakers.fencedPool = true;
      changes.push('fenced or shallow kids’ pool');
    }
  }

  if (
    /(no|avoid|without|zero).{0,20}(stair|step)/.test(lower) ||
    /(ground floor|lift|elevator|wheelchair|knee|elder|senior)/.test(lower)
  ) {
    nextDealbreakers.noStairs = true;
    changes.push('ground-floor or lift access');
  }

  const hourMatch = lower.match(/(?:under|within|less than|<=|≤|max|below)\s*(\d+(?:\.\d+)?)\s*(?:hr|hour)/);
  if (hourMatch) {
    const hrs = Number(hourMatch[1]);
    if (hrs <= 3 && nextDealbreakers.maxDriveHours >= 3) {
      nextDealbreakers.maxDriveHours = 3;
      changes.push('drive time ≤ 3 hrs');
    } else if (hrs <= 5 && nextDealbreakers.maxDriveHours >= 5) {
      nextDealbreakers.maxDriveHours = 5;
      changes.push('drive time ≤ 5 hrs');
    } else if (nextDealbreakers.maxDriveHours === 7) {
      nextDealbreakers.maxDriveHours = 7;
      changes.push('drive time ≤ 7 hrs');
    }
  }

  // Vibes & nature preferences (explicitly filter the page!)
  const requestedVibes: Vibe[] = [];
  if (
    /\b(nature|forest|hills?|estates?|coffee|tea|green|greenery|trees?|lakes?|rivers?|waterfalls?|mountains?|meadows?|woods)\b/.test(
      lower
    )
  ) {
    requestedVibes.push('Nature & Estates');
  }
  if (/\b(beach|beaches|coast|coastal|sea|ocean|shore)\b/.test(lower)) {
    requestedVibes.push('Calm Beach');
  }
  if (/\b(wildlife|safari|jungle|animals?|birds?)\b/.test(lower)) {
    requestedVibes.push('Wildlife');
  }
  if (/\b(heritage|palace|history|historical|colonial|temples?|culture|cultural)\b/.test(lower)) {
    requestedVibes.push('Heritage');
  }

  if (requestedVibes.length > 0) {
    nextVibes = requestedVibes;
    nextFilterByVibes = true;
    changes.push(`${requestedVibes.join(' / ').toLowerCase()} stays`);
  } else if (wantsRest && nextVibes.length === 0) {
    nextVibes = ['Nature & Estates'];
    nextFilterByVibes = true;
    changes.push('peaceful nature & estate stays');
  }

  // Destination detection
  const matchedDestinations: string[] = [];
  for (const alias of DESTINATION_ALIASES) {
    if (alias.match.test(query) && !matchedDestinations.includes(alias.canonical)) {
      matchedDestinations.push(alias.canonical);
    }
  }
  if (matchedDestinations.length > 0) {
    nextPreferredDestinations = matchedDestinations;
    nextFilterByDestinations = true;
    changes.push(`destination: ${matchedDestinations.join(', ')}`);
  }

  // Budget parsing (supports total trip budget like ₹15,000 for 3 days / 2 nights)
  const totalBudget = parseTotalBudgetInr(lower);
  if (totalBudget !== null) {
    const perNightTarget = Math.round(totalBudget / nights);
    nextMaxTotalBudget = totalBudget;
    nextFilterByBudget = true;
    if (perNightTarget <= 6000) {
      nextBudget = 'budget';
    } else if (perNightTarget <= 10000) {
      nextBudget = 'mid';
    } else {
      nextBudget = 'premium';
    }
    changes.push(
      `budget ≤ ₹${totalBudget.toLocaleString('en-IN')}${
        nextTripDays ? ` (~₹${perNightTarget.toLocaleString('en-IN')}/night)` : ''
      }`
    );
  } else if (/\b(budget|cheap|affordable|low cost|inexpensive)\b/.test(lower)) {
    nextBudget = 'budget';
    nextMaxTotalBudget = null;
    nextFilterByBudget = true;
    changes.push('budget tier (≤ ₹5k/night)');
  } else if (/\b(mid[- ]?range|moderate)\b/.test(lower)) {
    nextBudget = 'mid';
    nextMaxTotalBudget = null;
    nextFilterByBudget = true;
    changes.push('mid-range tier (≤ ₹10k/night)');
  } else if (/\b(premium|luxury|splurge|upscale)\b/.test(lower)) {
    nextBudget = 'premium';
    nextMaxTotalBudget = null;
    nextFilterByBudget = true;
    changes.push('premium tier (₹10k+/night)');
  }

  const intentParts = [...understoodNotes];
  if (changes.length > 0 && intentParts.length === 0) {
    intentParts.push(...changes.slice(0, 3));
  }
  const lastIntentSummary =
    intentParts.length > 0 ? intentParts.join(' • ') : currentContext.lastIntentSummary ?? null;

  const updatedContext: FamilyContextState = {
    ...currentContext,
    dealbreakers: nextDealbreakers,
    vibes: nextVibes,
    budgetTier: nextBudget,
    householdGroups: nextHouseholds,
    preferredDestinations: nextPreferredDestinations,
    tripDays: nextTripDays,
    maxTotalBudget: nextMaxTotalBudget,
    travelMonth: nextTravelMonth,
    filterByVibes: nextFilterByVibes,
    filterByBudget: nextFilterByBudget,
    filterByDestinations: nextFilterByDestinations,
    lastIntentSummary,
  };

  const before = filterAndRankStays(allStays, currentContext).stays;
  const after = filterAndRankStays(allStays, updatedContext).stays;

  const removed = before.filter(
    (b) => !after.some((a) => a.stay.id === b.stay.id)
  );

  const learnedNotes: string[] = [];
  if (currentContext.rejectedIds.length > 0) {
    learnedNotes.push(`${currentContext.rejectedIds.length} rejected`);
  }
  if (currentContext.savedIds.length > 0) {
    learnedNotes.push(`${currentContext.savedIds.length} saved`);
  }
  if ((currentContext.likedIds ?? []).length > 0) {
    learnedNotes.push(`${currentContext.likedIds!.length} liked`);
  }

  let explanation: string;
  if (changes.length === 0 && understoodNotes.length === 0) {
    explanation =
      'Try describing your mood, trip, or constraints — e.g. "Feeling burned out, peaceful 3-day nature family trip under ₹15,000" or "avoid difficult ghat roads".';
  } else if (after.length === 0) {
    const contextPrefix = understoodNotes.length
      ? `Understood: ${understoodNotes.join(' • ')}. `
      : '';
    explanation = `${contextPrefix}Filtered to 0 verified stays with ${
      changes.join(', ') || 'your current filters'
    }. Relax one constraint on the page to see alternatives.`;
  } else {
    const topPicks = after.slice(0, 2).map(({ stay }) => {
      const nightly = parseNightlyEstimate(stay.nightlyEstimate);
      const estTrip =
        nightly && nextTripDays
          ? ` (~₹${(nightly * nights).toLocaleString('en-IN')} est. for ${nights}n)`
          : ` (${stay.nightlyEstimate}/night)`;
      return `${stay.name} in ${stay.destination}${estTrip} — ${stay.driveTimeHours}h ${stay.suitability.ghatRoads.toLowerCase()}`;
    });

    const parts: string[] = [];
    if (understoodNotes.length > 0) {
      parts.push(`Understood: ${understoodNotes.join(' • ')}.`);
    }
    if (changes.length > 0) {
      parts.push(
        `Filtered page to ${after.length} stay${after.length === 1 ? '' : 's'} (${changes.join(', ')}${
          removed.length > 0 ? `, hid ${removed.length}` : ''
        }).`
      );
    } else {
      parts.push(`Showing ${after.length} verified match${after.length === 1 ? '' : 'es'}.`);
    }
    parts.push(`Top picks: ${topPicks.join('; ')}.`);
    if (learnedNotes.length > 0) {
      parts.push(`Adapted using your ${learnedNotes.join(' & ')} history.`);
    }
    explanation = parts.join(' ');
  }

  return { updatedContext, explanation };
}
