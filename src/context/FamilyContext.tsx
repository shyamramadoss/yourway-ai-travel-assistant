'use client';

import React, { createContext, useContext, useEffect, useReducer, useRef } from 'react';
import {
  BudgetTier,
  CoPilotMessage,
  Dealbreakers,
  DestinationCard,
  FamilyContextState,
  HouseholdGroup,
  INITIAL_FAMILY_CONTEXT,
  INITIAL_PREFERENCE_PROFILE,
  PreferenceProfile,
  Vibe,
} from '@/types/travel';
import destinationsData from '@/data/destinations.json';

const ALL_STAYS = destinationsData as DestinationCard[];
const STAY_BY_ID = new Map(ALL_STAYS.map((s) => [s.id, s]));

const STORAGE_KEY = 'family_feasibility_context_v1';

function clampWeight(n: number): number {
  return Math.max(-5, Math.min(5, Math.round(n * 10) / 10));
}

function adjustProfileForStay(
  current: PreferenceProfile | undefined,
  stayId: string,
  delta: number,
  options?: { tooFar?: boolean }
): PreferenceProfile {
  const base: PreferenceProfile = {
    vibeWeights: { ...(current?.vibeWeights ?? {}) },
    budgetWeights: { ...(current?.budgetWeights ?? {}) },
    destinationWeights: { ...(current?.destinationWeights ?? {}) },
    tooFarCount: current?.tooFarCount ?? 0,
    lastUpdated: new Date().toISOString(),
  };

  const stay = STAY_BY_ID.get(stayId);
  if (stay) {
    for (const vibe of stay.vibes) {
      base.vibeWeights[vibe] = clampWeight((base.vibeWeights[vibe] ?? 0) + delta);
    }
    base.budgetWeights[stay.priceTier] = clampWeight(
      (base.budgetWeights[stay.priceTier] ?? 0) + delta
    );
    base.destinationWeights[stay.destination] = clampWeight(
      (base.destinationWeights[stay.destination] ?? 0) + delta
    );
  }

  if (options?.tooFar) {
    base.tooFarCount = base.tooFarCount + 1;
  }

  return base;
}

function sanitizePreferenceProfile(raw: unknown): PreferenceProfile {
  if (!raw || typeof raw !== 'object') return INITIAL_PREFERENCE_PROFILE;
  const obj = raw as Record<string, unknown>;
  const vibeWeights: Partial<Record<Vibe, number>> = {};
  if (obj.vibeWeights && typeof obj.vibeWeights === 'object') {
    for (const [k, v] of Object.entries(obj.vibeWeights as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        vibeWeights[k as Vibe] = clampWeight(v);
      }
    }
  }
  const budgetWeights: Partial<Record<BudgetTier, number>> = {};
  if (obj.budgetWeights && typeof obj.budgetWeights === 'object') {
    for (const [k, v] of Object.entries(obj.budgetWeights as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        budgetWeights[k as BudgetTier] = clampWeight(v);
      }
    }
  }
  const destinationWeights: Record<string, number> = {};
  if (obj.destinationWeights && typeof obj.destinationWeights === 'object') {
    for (const [k, v] of Object.entries(obj.destinationWeights as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        destinationWeights[k] = clampWeight(v);
      }
    }
  }
  return {
    vibeWeights,
    budgetWeights,
    destinationWeights,
    tooFarCount:
      typeof obj.tooFarCount === 'number' && Number.isFinite(obj.tooFarCount) && obj.tooFarCount >= 0
        ? Math.floor(obj.tooFarCount)
        : 0,
    lastUpdated: typeof obj.lastUpdated === 'string' ? obj.lastUpdated : null,
  };
}

type Action =
  | { type: 'HYDRATE'; payload: FamilyContextState }
  | { type: 'TOGGLE_HOUSEHOLD'; payload: HouseholdGroup }
  | { type: 'SET_DEALBREAKER'; payload: Partial<Dealbreakers> }
  | { type: 'TOGGLE_VIBE'; payload: Vibe }
  | { type: 'SET_BUDGET'; payload: BudgetTier | null }
  | { type: 'COMPLETE_QUIZ' }
  | { type: 'RESET_QUIZ' }
  | { type: 'TOGGLE_SAVE'; payload: string }
  | { type: 'TOGGLE_LIKE'; payload: string }
  | { type: 'REJECT_STAY'; payload: string }
  | { type: 'MARK_TOO_FAR'; payload: string }
  | { type: 'APPLY_COPILOT'; payload: { context: FamilyContextState; userText: string; assistantText: string } }
  | { type: 'RELAX_CONSTRAINT'; payload: 'drive' | 'ghats' | 'pool' | 'stairs' | 'veg' | 'vibes' | 'budget' | 'destinations' }
  | { type: 'CLEAR_AI_FILTERS' }
  | { type: 'RESET_PREFERENCES' };

function reducer(state: FamilyContextState, action: Action): FamilyContextState {
  switch (action.type) {
    case 'HYDRATE':
      return action.payload;
    case 'TOGGLE_HOUSEHOLD': {
      const exists = state.householdGroups.includes(action.payload);
      return {
        ...state,
        householdGroups: exists
          ? state.householdGroups.filter((g) => g !== action.payload)
          : [...state.householdGroups, action.payload],
      };
    }
    case 'SET_DEALBREAKER':
      return {
        ...state,
        dealbreakers: { ...state.dealbreakers, ...action.payload },
      };
    case 'TOGGLE_VIBE': {
      const exists = state.vibes.includes(action.payload);
      return {
        ...state,
        vibes: exists
          ? state.vibes.filter((v) => v !== action.payload)
          : [...state.vibes, action.payload],
      };
    }
    case 'SET_BUDGET':
      return { ...state, budgetTier: action.payload };
    case 'COMPLETE_QUIZ':
      return { ...state, hasCompletedQuiz: true };
    case 'RESET_QUIZ':
      return { ...state, hasCompletedQuiz: false };
    case 'TOGGLE_SAVE': {
      const exists = state.savedIds.includes(action.payload);
      return {
        ...state,
        savedIds: exists
          ? state.savedIds.filter((id) => id !== action.payload)
          : [...state.savedIds, action.payload],
        preferenceProfile: adjustProfileForStay(
          state.preferenceProfile,
          action.payload,
          exists ? -0.5 : 1.5
        ),
      };
    }
    case 'TOGGLE_LIKE': {
      const exists = state.likedIds.includes(action.payload);
      return {
        ...state,
        likedIds: exists
          ? state.likedIds.filter((id) => id !== action.payload)
          : [...state.likedIds, action.payload],
        rejectedIds: state.rejectedIds.filter((id) => id !== action.payload),
        preferenceProfile: adjustProfileForStay(
          state.preferenceProfile,
          action.payload,
          exists ? -0.5 : 1.0
        ),
      };
    }
    case 'REJECT_STAY':
      return {
        ...state,
        rejectedIds: state.rejectedIds.includes(action.payload)
          ? state.rejectedIds
          : [...state.rejectedIds, action.payload],
        savedIds: state.savedIds.filter((id) => id !== action.payload),
        likedIds: state.likedIds.filter((id) => id !== action.payload),
        preferenceProfile: adjustProfileForStay(
          state.preferenceProfile,
          action.payload,
          -1.5
        ),
      };
    case 'MARK_TOO_FAR':
      return {
        ...state,
        tooFarIds: state.tooFarIds.includes(action.payload)
          ? state.tooFarIds
          : [...state.tooFarIds, action.payload],
        savedIds: state.savedIds.filter((id) => id !== action.payload),
        preferenceProfile: adjustProfileForStay(
          state.preferenceProfile,
          action.payload,
          -0.5,
          { tooFar: true }
        ),
      };
    case 'APPLY_COPILOT': {
      const newMessages: CoPilotMessage[] = [
        { id: `u-${Date.now()}`, role: 'user', text: action.payload.userText },
        { id: `a-${Date.now() + 1}`, role: 'assistant', text: action.payload.assistantText },
      ];
      return {
        ...action.payload.context,
        copilotHistory: [...state.copilotHistory, ...newMessages],
      };
    }
    case 'RELAX_CONSTRAINT': {
      const d = { ...state.dealbreakers };
      let next = { ...state };
      if (action.payload === 'drive') d.maxDriveHours = 7;
      if (action.payload === 'ghats') d.noGhats = false;
      if (action.payload === 'pool') d.fencedPool = false;
      if (action.payload === 'stairs') d.noStairs = false;
      if (action.payload === 'veg') d.pureVeg = false;
      if (action.payload === 'vibes') {
        next = { ...next, vibes: [], filterByVibes: false };
      }
      if (action.payload === 'budget') {
        next = { ...next, budgetTier: null, maxTotalBudget: null, filterByBudget: false };
      }
      if (action.payload === 'destinations') {
        next = { ...next, preferredDestinations: [], filterByDestinations: false };
      }
      return { ...next, dealbreakers: d };
    }
    case 'CLEAR_AI_FILTERS':
      return {
        ...state,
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
    case 'RESET_PREFERENCES':
      return {
        ...state,
        preferenceProfile: INITIAL_PREFERENCE_PROFILE,
      };
    default:
      return state;
  }
}

interface ContextValue {
  state: FamilyContextState;
  dispatch: React.Dispatch<Action>;
}

const FamilyContext = createContext<ContextValue | null>(null);

export function FamilyProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, INITIAL_FAMILY_CONTEXT);
  const hydratedRef = useRef(false);

  useEffect(() => {
    try {
      const raw =
        localStorage.getItem(STORAGE_KEY) ||
        sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsedRaw = JSON.parse(raw) as unknown;
        if (parsedRaw && typeof parsedRaw === 'object' && !Array.isArray(parsedRaw)) {
          const parsed = parsedRaw as Partial<FamilyContextState>;
          const safeMonth =
            typeof parsed.travelMonth === 'number' &&
            Number.isInteger(parsed.travelMonth) &&
            parsed.travelMonth >= 1 &&
            parsed.travelMonth <= 12
              ? parsed.travelMonth
              : null;
          dispatch({
            type: 'HYDRATE',
            payload: {
              ...INITIAL_FAMILY_CONTEXT,
              ...parsed,
              dealbreakers: {
                ...INITIAL_FAMILY_CONTEXT.dealbreakers,
                ...(parsed.dealbreakers && typeof parsed.dealbreakers === 'object'
                  ? parsed.dealbreakers
                  : {}),
              },
              householdGroups: Array.isArray(parsed.householdGroups)
                ? parsed.householdGroups
                : [],
              vibes: Array.isArray(parsed.vibes) ? parsed.vibes : [],
              savedIds: Array.isArray(parsed.savedIds) ? parsed.savedIds : [],
              likedIds: Array.isArray(parsed.likedIds) ? parsed.likedIds : [],
              rejectedIds: Array.isArray(parsed.rejectedIds) ? parsed.rejectedIds : [],
              tooFarIds: Array.isArray(parsed.tooFarIds) ? parsed.tooFarIds : [],
              preferredDestinations: Array.isArray(parsed.preferredDestinations)
                ? parsed.preferredDestinations
                : [],
              copilotHistory: Array.isArray(parsed.copilotHistory)
                ? parsed.copilotHistory
                : [],
              tripDays:
                typeof parsed.tripDays === 'number' && Number.isFinite(parsed.tripDays)
                  ? parsed.tripDays
                  : null,
              maxTotalBudget:
                typeof parsed.maxTotalBudget === 'number' && Number.isFinite(parsed.maxTotalBudget)
                  ? parsed.maxTotalBudget
                  : null,
              travelMonth: safeMonth,
              preferenceProfile: sanitizePreferenceProfile(parsed.preferenceProfile),
              filterByVibes: Boolean(parsed.filterByVibes),
              filterByBudget: Boolean(parsed.filterByBudget),
              filterByDestinations: Boolean(parsed.filterByDestinations),
              lastIntentSummary:
                typeof parsed.lastIntentSummary === 'string' ? parsed.lastIntentSummary : null,
            },
          });
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      hydratedRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      const serialized = JSON.stringify(state);
      localStorage.setItem(STORAGE_KEY, serialized);
      sessionStorage.setItem(STORAGE_KEY, serialized);
    } catch {
      // ignore storage errors
    }
  }, [state]);

  return (
    <FamilyContext.Provider value={{ state, dispatch }}>
      {children}
    </FamilyContext.Provider>
  );
}

export function useFamily() {
  const ctx = useContext(FamilyContext);
  if (!ctx) throw new Error('useFamily must be used within FamilyProvider');
  return ctx;
}
