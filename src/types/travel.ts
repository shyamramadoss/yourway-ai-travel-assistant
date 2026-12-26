export type HouseholdGroup = 'toddlers' | 'kids' | 'teens' | 'elders';

export type Vibe =
  | 'Nature & Estates'
  | 'Calm Beach'
  | 'Wildlife'
  | 'Heritage';

export type BudgetTier = 'budget' | 'mid' | 'premium';

export type PoolSafety = 'Fenced' | 'Shallow section' | 'Unfenced' | 'No pool';
export type StairsAndLift =
  | 'Ground floor'
  | 'Lift to all floors'
  | 'Stairs required';
export type GhatRoads = 'Flat highway' | 'Moderate curves' | 'Heavy ghats';
export type LastMileRoad = 'Paved & lit' | 'Unpaved stretch' | 'Isolated';
export type KitchenFood = 'Pure veg' | 'Separate veg kitchen' | 'Mixed';

export interface Suitability {
  poolSafety: PoolSafety;
  stairsAndLift: StairsAndLift;
  ghatRoads: GhatRoads;
  lastMileRoad: LastMileRoad;
  nearestMedical: string;
  kitchenFood: KitchenFood;
}

export interface VerificationMeta {
  source: string;
  verifiedMonthYear: string;
}

export interface OutboundLinks {
  bookingComUrl?: string;
  airbnbUrl?: string;
  whatsappNumber?: string;
}

export type SeasonSuitability =
  | 'ideal'
  | 'moderate'
  | 'caution'
  | 'avoid'
  | 'unknown';

export type SeasonalRiskLevel = 'low' | 'moderate' | 'high' | 'unknown';

export interface SeasonalInfo {
  bestVisitingMonths: number[] | null;
  monsoonSuitability: SeasonSuitability;
  summerSuitability: SeasonSuitability;
  seasonalAccessibilityNotes: string | null;
  seasonalRiskLevel: SeasonalRiskLevel;
  seasonalDataVerified: boolean;
  seasonalSource: string | null;
}

export interface PreferenceProfile {
  vibeWeights: Partial<Record<Vibe, number>>;
  budgetWeights: Partial<Record<BudgetTier, number>>;
  destinationWeights: Record<string, number>;
  tooFarCount: number;
  lastUpdated: string | null;
}

export interface DestinationCard {
  id: string;
  name: string;
  destination: string;
  driveTimeHours: number;
  distanceKm: number;
  priceTier: BudgetTier;
  nightlyEstimate: string;
  vibes: Vibe[];
  idealFor: HouseholdGroup[];
  summary: string;
  photos: string[];
  suitability: Suitability;
  verification: VerificationMeta;
  outboundLinks: OutboundLinks;
  seasonal?: SeasonalInfo;
}

export interface Dealbreakers {
  noStairs: boolean;
  fencedPool: boolean;
  noGhats: boolean;
  pureVeg: boolean;
  maxDriveHours: 3 | 5 | 7;
}

export interface CoPilotMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

export interface FamilyContextState {
  hasCompletedQuiz: boolean;
  householdGroups: HouseholdGroup[];
  dealbreakers: Dealbreakers;
  vibes: Vibe[];
  budgetTier: BudgetTier | null;
  savedIds: string[];
  likedIds: string[];
  rejectedIds: string[];
  tooFarIds: string[];
  preferredDestinations: string[];
  tripDays?: number | null;
  maxTotalBudget?: number | null;
  filterByVibes?: boolean;
  filterByBudget?: boolean;
  filterByDestinations?: boolean;
  lastIntentSummary?: string | null;
  travelMonth?: number | null;
  preferenceProfile?: PreferenceProfile;
  copilotHistory: CoPilotMessage[];
}

export const INITIAL_PREFERENCE_PROFILE: PreferenceProfile = {
  vibeWeights: {},
  budgetWeights: {},
  destinationWeights: {},
  tooFarCount: 0,
  lastUpdated: null,
};

export const INITIAL_FAMILY_CONTEXT: FamilyContextState = {
  hasCompletedQuiz: false,
  householdGroups: [],
  dealbreakers: {
    noStairs: false,
    fencedPool: false,
    noGhats: false,
    pureVeg: false,
    maxDriveHours: 7,
  },
  vibes: [],
  budgetTier: null,
  savedIds: [],
  likedIds: [],
  rejectedIds: [],
  tooFarIds: [],
  preferredDestinations: [],
  tripDays: null,
  maxTotalBudget: null,
  filterByVibes: false,
  filterByBudget: false,
  filterByDestinations: false,
  lastIntentSummary: null,
  travelMonth: null,
  preferenceProfile: INITIAL_PREFERENCE_PROFILE,
  copilotHistory: [],
};
