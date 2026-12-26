'use client';

import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ShieldCheck, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import destinationsRaw from '@/data/destinations.json';
import { DestinationCard } from '@/types/travel';
import { useFamily } from '@/context/FamilyContext';
import { filterAndRankStays } from '@/lib/filterAndRank';
import { QuizShell } from '@/components/quiz/QuizShell';
import { StayCard } from '@/components/feed/StayCard';
import { ShareBar } from '@/components/feed/ShareBar';
import { CoPilotBar } from '@/components/copilot/CoPilotBar';
import { Toast } from '@/components/ui/Toast';

const allStays = destinationsRaw as DestinationCard[];

export default function HomePage() {
  const { state, dispatch } = useFamily();
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const { stays, blockingConstraints } = useMemo(
    () => filterAndRankStays(allStays, state),
    [state]
  );

  const savedStays = useMemo(
    () => allStays.filter((s) => state.savedIds.includes(s.id)),
    [state.savedIds]
  );

  if (!state.hasCompletedQuiz) {
    return <QuizShell />;
  }

  return (
    <div className="min-h-screen pb-28">
      <Toast message={toast} />

      {/* Frosted Sticky Header */}
      <header className="glass-surface sticky top-0 z-30 border-x-0 border-t-0">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1d1d1f] text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold leading-none tracking-tight text-[#1d1d1f]">
                YourWay
              </p>
              <p className="mt-0.5 text-[11px] text-[#6e6e73]">
                {stays.length} verified stays from Bengaluru
              </p>
            </div>
          </div>

          <button
            onClick={() => dispatch({ type: 'RESET_QUIZ' })}
            className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3.5 text-xs font-medium text-[#1d1d1f] transition-colors hover:border-black/20"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Edit filters
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 pt-6 sm:px-6">
        {/* Active Constraints Strip */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-[#1d1d1f] px-3 py-1 text-[11px] font-medium text-white">
            ≤ {state.dealbreakers.maxDriveHours} hrs drive
          </span>
          {state.dealbreakers.noStairs && (
            <span className="rounded-full bg-[#ebf5f0] px-3 py-1 text-[11px] font-medium text-[#246a4d]">
              No stairs / lift
            </span>
          )}
          {state.dealbreakers.fencedPool && (
            <span className="rounded-full bg-[#ebf5f0] px-3 py-1 text-[11px] font-medium text-[#246a4d]">
              Fenced / shallow pool
            </span>
          )}
          {state.dealbreakers.noGhats && (
            <span className="rounded-full bg-[#ebf5f0] px-3 py-1 text-[11px] font-medium text-[#246a4d]">
              No ghat roads
            </span>
          )}
          {state.dealbreakers.pureVeg && (
            <span className="rounded-full bg-[#ebf5f0] px-3 py-1 text-[11px] font-medium text-[#246a4d]">
              Pure-veg / separate kitchen
            </span>
          )}
          {state.filterByVibes && state.vibes.length > 0 && (
            <button
              type="button"
              onClick={() => dispatch({ type: 'RELAX_CONSTRAINT', payload: 'vibes' })}
              className="inline-flex items-center gap-1 rounded-full border border-[#1d1d1f]/15 bg-white px-3 py-1 text-[11px] font-medium text-[#1d1d1f] hover:border-[#1d1d1f]/35"
            >
              {state.vibes.join(' • ')}
              <X className="h-3 w-3 text-[#6e6e73]" />
            </button>
          )}
          {state.filterByBudget && (state.maxTotalBudget || state.budgetTier) && (
            <button
              type="button"
              onClick={() => dispatch({ type: 'RELAX_CONSTRAINT', payload: 'budget' })}
              className="inline-flex items-center gap-1 rounded-full border border-[#1d1d1f]/15 bg-white px-3 py-1 text-[11px] font-medium text-[#1d1d1f] hover:border-[#1d1d1f]/35"
            >
              {state.maxTotalBudget
                ? `≤ ₹${state.maxTotalBudget.toLocaleString('en-IN')}${state.tripDays ? ` (${state.tripDays}d)` : ''}`
                : `Tier: ${state.budgetTier}`}
              <X className="h-3 w-3 text-[#6e6e73]" />
            </button>
          )}
          {state.filterByDestinations && state.preferredDestinations.length > 0 && (
            <button
              type="button"
              onClick={() =>
                dispatch({ type: 'RELAX_CONSTRAINT', payload: 'destinations' })
              }
              className="inline-flex items-center gap-1 rounded-full border border-[#1d1d1f]/15 bg-white px-3 py-1 text-[11px] font-medium text-[#1d1d1f] hover:border-[#1d1d1f]/35"
            >
              {state.preferredDestinations.join(', ')}
              <X className="h-3 w-3 text-[#6e6e73]" />
            </button>
          )}
        </div>

        {/* Active AI Co-Pilot Filter Summary */}
        {(state.filterByVibes || state.filterByBudget || state.filterByDestinations || state.lastIntentSummary) && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#246a4d]/15 bg-[#ebf5f0]/70 px-4 py-2.5 text-xs text-[#1d1d1f]"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#246a4d]" />
              <span>
                <span className="font-semibold text-[#246a4d]">
                  Filtered by Co-Pilot:
                </span>{' '}
                {state.lastIntentSummary || 'Active voice/text preferences'} • Showing{' '}
                <span className="font-semibold">{stays.length}</span> of {allStays.length} stays
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                dispatch({ type: 'CLEAR_AI_FILTERS' });
                showToast('Cleared AI filters (safety rules kept)');
              }}
              className="rounded-full bg-white px-3 py-1 text-[11px] font-medium text-[#1d1d1f] shadow-sm hover:bg-[#f5f5f7]"
            >
              Clear AI filters
            </button>
          </motion.div>
        )}

        {/* Shareable Co-Decider Bar */}
        <ShareBar savedStays={savedStays} onNotify={showToast} />

        {/* Feed or Empty State */}
        {stays.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="apple-card rounded-3xl p-8 text-center"
          >
            <h2 className="mb-2 text-xl font-semibold tracking-tight text-[#1d1d1f]">
              No stays match every strict filter
            </h2>
            <p className="mx-auto mb-6 max-w-md text-sm text-[#6e6e73]">
              We refused to show unverified compromises. Currently blocking:{' '}
              <span className="font-medium text-[#1d1d1f]">
                {blockingConstraints.join(', ') || 'your recent reactions'}
              </span>
              .
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {state.dealbreakers.maxDriveHours < 7 && (
                <button
                  onClick={() =>
                    dispatch({ type: 'RELAX_CONSTRAINT', payload: 'drive' })
                  }
                  className="min-h-[42px] rounded-full bg-[#1d1d1f] px-4 text-xs font-medium text-white"
                >
                  Expand drive time to ≤ 7 hrs
                </button>
              )}
              {state.dealbreakers.noGhats && (
                <button
                  onClick={() =>
                    dispatch({ type: 'RELAX_CONSTRAINT', payload: 'ghats' })
                  }
                  className="min-h-[42px] rounded-full border border-black/15 bg-white px-4 text-xs font-medium text-[#1d1d1f]"
                >
                  Allow moderate curves
                </button>
              )}
              {state.dealbreakers.fencedPool && (
                <button
                  onClick={() =>
                    dispatch({ type: 'RELAX_CONSTRAINT', payload: 'pool' })
                  }
                  className="min-h-[42px] rounded-full border border-black/15 bg-white px-4 text-xs font-medium text-[#1d1d1f]"
                >
                  Remove pool requirement
                </button>
              )}
              {state.dealbreakers.pureVeg && (
                <button
                  onClick={() =>
                    dispatch({ type: 'RELAX_CONSTRAINT', payload: 'veg' })
                  }
                  className="min-h-[42px] rounded-full border border-black/15 bg-white px-4 text-xs font-medium text-[#1d1d1f]"
                >
                  Allow mixed kitchens
                </button>
              )}
              {state.dealbreakers.noStairs && (
                <button
                  onClick={() =>
                    dispatch({ type: 'RELAX_CONSTRAINT', payload: 'stairs' })
                  }
                  className="min-h-[42px] rounded-full border border-black/15 bg-white px-4 text-xs font-medium text-[#1d1d1f]"
                >
                  Allow stairs
                </button>
              )}
              {state.filterByVibes && (
                <button
                  onClick={() =>
                    dispatch({ type: 'RELAX_CONSTRAINT', payload: 'vibes' })
                  }
                  className="min-h-[42px] rounded-full border border-black/15 bg-white px-4 text-xs font-medium text-[#1d1d1f]"
                >
                  Clear vibe filter
                </button>
              )}
              {state.filterByBudget && (
                <button
                  onClick={() =>
                    dispatch({ type: 'RELAX_CONSTRAINT', payload: 'budget' })
                  }
                  className="min-h-[42px] rounded-full border border-black/15 bg-white px-4 text-xs font-medium text-[#1d1d1f]"
                >
                  Clear budget filter
                </button>
              )}
              {state.filterByDestinations && (
                <button
                  onClick={() =>
                    dispatch({ type: 'RELAX_CONSTRAINT', payload: 'destinations' })
                  }
                  className="min-h-[42px] rounded-full border border-black/15 bg-white px-4 text-xs font-medium text-[#1d1d1f]"
                >
                  Show all destinations
                </button>
              )}
            </div>
          </motion.div>
        ) : (
          <div className="space-y-6">
            <AnimatePresence mode="popLayout">
              {stays.map(({ stay, whyItFitsBadge }) => (
                <StayCard
                  key={stay.id}
                  stay={stay}
                  whyItFitsBadge={whyItFitsBadge}
                  isSaved={state.savedIds.includes(stay.id)}
                  isLiked={state.likedIds.includes(stay.id)}
                  onToggleSave={() => {
                    const already = state.savedIds.includes(stay.id);
                    dispatch({ type: 'TOGGLE_SAVE', payload: stay.id });
                    showToast(
                      already ? 'Removed from shortlist' : 'Saved to shortlist'
                    );
                  }}
                  onToggleLike={() => {
                    const already = state.likedIds.includes(stay.id);
                    dispatch({ type: 'TOGGLE_LIKE', payload: stay.id });
                    showToast(
                      already ? 'Removed like' : 'Liked — boosting similar stays'
                    );
                  }}
                  onReject={() => {
                    dispatch({ type: 'REJECT_STAY', payload: stay.id });
                    showToast('Hidden & feed re-ranked');
                  }}
                  onTooFar={() => {
                    dispatch({ type: 'MARK_TOO_FAR', payload: stay.id });
                    showToast('Prioritizing closer drives');
                  }}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </main>

      <CoPilotBar allStays={allStays} />
    </div>
  );
}
