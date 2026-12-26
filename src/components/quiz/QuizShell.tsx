'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useFamily } from '@/context/FamilyContext';
import { BudgetTier, HouseholdGroup, Vibe } from '@/types/travel';

const HOUSEHOLD_OPTIONS: { id: HouseholdGroup; label: string; sub: string }[] = [
  { id: 'toddlers', label: 'Toddlers', sub: 'Ages 0–3' },
  { id: 'kids', label: 'Kids', sub: 'Ages 4–12' },
  { id: 'teens', label: 'Teens', sub: 'Ages 13+' },
  { id: 'elders', label: 'Elders', sub: 'Ages 60+' },
];

const VIBE_OPTIONS: Vibe[] = [
  'Nature & Estates',
  'Calm Beach',
  'Wildlife',
  'Heritage',
];

const BUDGET_OPTIONS: { id: BudgetTier; label: string; range: string }[] = [
  { id: 'budget', label: 'Budget', range: '≤ ₹5k / night' },
  { id: 'mid', label: 'Mid-range', range: '₹5k–₹10k / night' },
  { id: 'premium', label: 'Premium', range: '₹10k+ / night' },
];

const DRIVE_OPTIONS: (3 | 5 | 7)[] = [3, 5, 7];

export function QuizShell() {
  const { state, dispatch } = useFamily();
  const [step, setStep] = useState(0);

  const toggleItems: {
    key: 'noStairs' | 'fencedPool' | 'noGhats' | 'pureVeg';
    title: string;
    desc: string;
  }[] = [
    {
      key: 'noStairs',
      title: 'No stairs / lift access',
      desc: 'Ground-floor rooms or full-floor elevator for elders & strollers',
    },
    {
      key: 'fencedPool',
      title: 'Fenced pool or shallow kids’ section',
      desc: 'Removes stays with unfenced deep pools',
    },
    {
      key: 'noGhats',
      title: 'No steep ghat / winding roads',
      desc: 'Flat highway routes only (prevents motion sickness)',
    },
    {
      key: 'pureVeg',
      title: 'Pure-vegetarian kitchen',
      desc: 'Pure-veg or strictly separate vegetarian kitchen',
    },
  ];

  const progress = ((step + 1) / 3) * 100;

  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col justify-between px-5 py-8 sm:py-12">
      {/* Top Bar */}
      <div>
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1d1d1f] text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight">
              YourWay
            </span>
          </div>
          <span className="rounded-full bg-[#f5f5f7] px-3 py-1 text-xs font-medium text-[#6e6e73]">
            From Bengaluru
          </span>
        </div>

        {/* Hairline Progress Bar */}
        <div className="mb-8 h-1 w-full overflow-hidden rounded-full bg-black/[0.06]">
          <motion.div
            className="h-full rounded-full bg-[#1d1d1f]"
            animate={{ width: `${progress}%` }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          />
        </div>

        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div
              key="step-0"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            >
              <p className="mb-2 text-xs font-semibold tracking-widest text-[#6e6e73] uppercase">
                Step 1 of 3 • 30-second setup
              </p>
              <h1 className="mb-3 text-3xl font-semibold tracking-tight text-[#1d1d1f] sm:text-4xl">
                Who’s traveling this weekend?
              </h1>
              <p className="mb-8 text-[15px] leading-relaxed text-[#6e6e73]">
                Select every age group in your family so we can verify safety,
                access, and comfort upfront.
              </p>

              <div className="grid grid-cols-2 gap-3">
                {HOUSEHOLD_OPTIONS.map((opt) => {
                  const active = state.householdGroups.includes(opt.id);
                  return (
                    <motion.button
                      key={opt.id}
                      whileTap={{ scale: 0.97 }}
                      onClick={() =>
                        dispatch({ type: 'TOGGLE_HOUSEHOLD', payload: opt.id })
                      }
                      className={`flex min-h-[84px] flex-col items-start justify-between rounded-2xl border p-4 text-left transition-all ${
                        active
                          ? 'border-[#1d1d1f] bg-[#1d1d1f] text-white shadow-sm'
                          : 'border-black/[0.08] bg-white text-[#1d1d1f] hover:border-black/20'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="text-[15px] font-semibold">
                          {opt.label}
                        </span>
                        {active && <Check className="h-4 w-4 text-emerald-400" />}
                      </div>
                      <span
                        className={`text-xs ${
                          active ? 'text-white/75' : 'text-[#6e6e73]'
                        }`}
                      >
                        {opt.sub}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            >
              <p className="mb-2 text-xs font-semibold tracking-widest text-[#6e6e73] uppercase">
                Step 2 of 3 • Hard dealbreakers
              </p>
              <h1 className="mb-3 text-3xl font-semibold tracking-tight text-[#1d1d1f] sm:text-4xl">
                What’s non-negotiable?
              </h1>
              <p className="mb-7 text-[15px] leading-relaxed text-[#6e6e73]">
                We strictly hide any property that fails these checks—no
                marketing surprises.
              </p>

              <div className="space-y-2.5">
                {toggleItems.map((item) => {
                  const on = state.dealbreakers[item.key];
                  return (
                    <motion.button
                      key={item.key}
                      whileTap={{ scale: 0.99 }}
                      onClick={() =>
                        dispatch({
                          type: 'SET_DEALBREAKER',
                          payload: { [item.key]: !on },
                        })
                      }
                      className="flex min-h-[68px] w-full items-center justify-between gap-4 rounded-2xl border border-black/[0.08] bg-white px-4 py-3.5 text-left transition-colors hover:border-black/15"
                    >
                      <div>
                        <p className="text-[15px] font-medium text-[#1d1d1f]">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[#6e6e73]">
                          {item.desc}
                        </p>
                      </div>
                      <div
                        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                          on ? 'bg-[#1d1d1f]' : 'bg-black/10'
                        }`}
                      >
                        <motion.span
                          layout
                          transition={{
                            type: 'spring',
                            stiffness: 500,
                            damping: 35,
                          }}
                          className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm ${
                            on ? 'right-1' : 'left-1'
                          }`}
                        />
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              <div className="mt-6">
                <p className="mb-2.5 text-xs font-semibold tracking-wider text-[#6e6e73] uppercase">
                  Max drive time from Bengaluru
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {DRIVE_OPTIONS.map((hrs) => {
                    const active = state.dealbreakers.maxDriveHours === hrs;
                    return (
                      <motion.button
                        key={hrs}
                        whileTap={{ scale: 0.96 }}
                        onClick={() =>
                          dispatch({
                            type: 'SET_DEALBREAKER',
                            payload: { maxDriveHours: hrs },
                          })
                        }
                        className={`min-h-[48px] rounded-full border text-sm font-medium transition-all ${
                          active
                            ? 'border-[#1d1d1f] bg-[#1d1d1f] text-white'
                            : 'border-black/[0.08] bg-white text-[#1d1d1f] hover:border-black/20'
                        }`}
                      >
                        ≤ {hrs} hrs
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            >
              <p className="mb-2 text-xs font-semibold tracking-widest text-[#6e6e73] uppercase">
                Step 3 of 3 • Vibe & budget
              </p>
              <h1 className="mb-3 text-3xl font-semibold tracking-tight text-[#1d1d1f] sm:text-4xl">
                Set the mood.
              </h1>
              <p className="mb-7 text-[15px] leading-relaxed text-[#6e6e73]">
                Optional soft preferences to rank your verified matches.
              </p>

              <p className="mb-2.5 text-xs font-semibold tracking-wider text-[#6e6e73] uppercase">
                Family vibe
              </p>
              <div className="mb-7 flex flex-wrap gap-2.5">
                {VIBE_OPTIONS.map((vibe) => {
                  const active = state.vibes.includes(vibe);
                  return (
                    <motion.button
                      key={vibe}
                      whileTap={{ scale: 0.96 }}
                      onClick={() =>
                        dispatch({ type: 'TOGGLE_VIBE', payload: vibe })
                      }
                      className={`min-h-[46px] rounded-full border px-5 text-sm font-medium transition-all ${
                        active
                          ? 'border-[#1d1d1f] bg-[#1d1d1f] text-white'
                          : 'border-black/[0.08] bg-white text-[#1d1d1f] hover:border-black/20'
                      }`}
                    >
                      {vibe}
                    </motion.button>
                  );
                })}
              </div>

              <p className="mb-2.5 text-xs font-semibold tracking-wider text-[#6e6e73] uppercase">
                Nightly budget tier
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {BUDGET_OPTIONS.map((opt) => {
                  const active = state.budgetTier === opt.id;
                  return (
                    <motion.button
                      key={opt.id}
                      whileTap={{ scale: 0.97 }}
                      onClick={() =>
                        dispatch({
                          type: 'SET_BUDGET',
                          payload: active ? null : opt.id,
                        })
                      }
                      className={`flex min-h-[68px] flex-col items-start justify-center rounded-2xl border px-4 py-3 text-left transition-all ${
                        active
                          ? 'border-[#1d1d1f] bg-[#1d1d1f] text-white'
                          : 'border-black/[0.08] bg-white text-[#1d1d1f] hover:border-black/20'
                      }`}
                    >
                      <span className="text-sm font-semibold">{opt.label}</span>
                      <span
                        className={`text-xs ${
                          active ? 'text-white/75' : 'text-[#6e6e73]'
                        }`}
                      >
                        {opt.range}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Navigation */}
      <div className="mt-10 flex items-center justify-between gap-3 border-t border-black/[0.06] pt-6">
        {step > 0 ? (
          <button
            onClick={() => setStep((s) => s - 1)}
            className="flex min-h-[48px] items-center gap-1.5 rounded-full px-4 text-sm font-medium text-[#6e6e73] transition-colors hover:text-[#1d1d1f]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
        ) : (
          <div />
        )}

        {step < 2 ? (
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={() => setStep((s) => s + 1)}
            className="flex min-h-[48px] items-center gap-2 rounded-full bg-[#1d1d1f] px-6 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            Continue
            <ArrowRight className="h-4 w-4" />
          </motion.button>
        ) : (
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={() => dispatch({ type: 'COMPLETE_QUIZ' })}
            className="flex min-h-[48px] items-center gap-2 rounded-full bg-[#1d1d1f] px-6 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            <Sparkles className="h-4 w-4" />
            Show verified stays
          </motion.button>
        )}
      </div>
    </div>
  );
}
