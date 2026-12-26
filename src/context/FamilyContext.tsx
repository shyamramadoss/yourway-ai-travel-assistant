'use client';

import React, { createContext, useContext, useEffect, useReducer, useRef } from 'react';
import {
  BudgetTier,
  CoPilotMessage,
  Dealbreakers,
  FamilyContextState,
  HouseholdGroup,
  INITIAL_FAMILY_CONTEXT,
  Vibe,
} from '@/types/travel';

const STORAGE_KEY = 'family_feasibility_context_v1';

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
  | { type: 'CLEAR_AI_FILTERS' };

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
      };
    case 'MARK_TOO_FAR':
      return {
        ...state,
        tooFarIds: state.tooFarIds.includes(action.payload)
          ? state.tooFarIds
          : [...state.tooFarIds, action.payload],
        savedIds: state.savedIds.filter((id) => id !== action.payload),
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
        filterByVibes: false,
        filterByBudget: false,
        filterByDestinations: false,
        lastIntentSummary: null,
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
        const parsed = JSON.parse(raw) as Partial<FamilyContextState>;
        dispatch({
          type: 'HYDRATE',
          payload: {
            ...INITIAL_FAMILY_CONTEXT,
            ...parsed,
            dealbreakers: {
              ...INITIAL_FAMILY_CONTEXT.dealbreakers,
              ...(parsed.dealbreakers ?? {}),
            },
            likedIds: parsed.likedIds ?? [],
            preferredDestinations: parsed.preferredDestinations ?? [],
            tripDays: parsed.tripDays ?? null,
            maxTotalBudget: parsed.maxTotalBudget ?? null,
            filterByVibes: Boolean(parsed.filterByVibes),
            filterByBudget: Boolean(parsed.filterByBudget),
            filterByDestinations: Boolean(parsed.filterByDestinations),
            lastIntentSummary: parsed.lastIntentSummary ?? null,
          },
        });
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
