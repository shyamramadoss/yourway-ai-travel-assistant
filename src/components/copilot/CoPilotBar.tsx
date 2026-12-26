'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, Loader2, Mic, MicOff, Sparkles, X } from 'lucide-react';
import { useFamily } from '@/context/FamilyContext';
import { parseCoPilotQuery } from '@/lib/copilotParser';
import { filterAndRankStays } from '@/lib/filterAndRank';
import { DestinationCard, FamilyContextState } from '@/types/travel';

interface CoPilotBarProps {
  allStays: DestinationCard[];
}

const SUGGESTIONS = [
  'Flat roads under 4 hours',
  'Must have pure veg kitchen',
  'Fenced pool & ground floor',
];

interface SpeechRecognitionResultEvent {
  results: ArrayLike<{
    isFinal?: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

export function CoPilotBar({ allStays }: CoPilotBarProps) {
  const { state, dispatch } = useFamily();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const speechSupported = useSyncExternalStore(
    () => () => {},
    () => {
      const win = window as unknown as {
        SpeechRecognition?: SpeechRecognitionCtor;
        webkitSpeechRecognition?: SpeechRecognitionCtor;
      };
      return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
    },
    () => false
  );
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const transcriptRef = useRef('');
  const submittedFromVoiceRef = useRef(false);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const handleSubmit = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    setInput('');
    setVoiceError(null);
    setOpen(true);
    setIsLoading(true);

    const availableDestinations = Array.from(
      new Set(allStays.map((s) => s.destination))
    );

    const beforeCount = filterAndRankStays(allStays, state).stays.length;

    try {
      const res = await fetch('/api/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          context: state,
          availableDestinations,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const intent = data?.intent;
        if (intent) {
          let nextContext: FamilyContextState;
          if (intent.clearSoftFilters) {
            nextContext = {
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
          } else {
            const nextVibes = intent.vibes
              ? intent.replaceVibes || state.vibes.length === 0
                ? intent.vibes
                : Array.from(new Set([...intent.vibes, ...state.vibes]))
              : state.vibes;

            const hasVibeFilter = Boolean(intent.vibes && intent.vibes.length > 0);
            const hasBudgetFilter = Boolean(intent.budgetTier || intent.maxTotalBudget);
            const hasDestFilter = Boolean(
              intent.preferredDestinations && intent.preferredDestinations.length > 0
            );

            nextContext = {
              ...state,
              dealbreakers: {
                ...state.dealbreakers,
                ...(intent.dealbreakers ?? {}),
                // Safety guarantee: never weaken existing strict dealbreakers
                noStairs: state.dealbreakers.noStairs || Boolean(intent.dealbreakers?.noStairs),
                fencedPool: state.dealbreakers.fencedPool || Boolean(intent.dealbreakers?.fencedPool),
                noGhats: state.dealbreakers.noGhats || Boolean(intent.dealbreakers?.noGhats),
                pureVeg: state.dealbreakers.pureVeg || Boolean(intent.dealbreakers?.pureVeg),
                maxDriveHours: intent.dealbreakers?.maxDriveHours
                  ? (Math.min(
                      state.dealbreakers.maxDriveHours,
                      intent.dealbreakers.maxDriveHours
                    ) as 3 | 5 | 7)
                  : state.dealbreakers.maxDriveHours,
              },
              vibes: nextVibes,
              budgetTier: intent.budgetTier ?? state.budgetTier,
              tripDays: intent.tripDays ?? state.tripDays ?? null,
              travelMonth:
                intent.travelMonth !== undefined
                  ? intent.travelMonth
                  : state.travelMonth ?? null,
              maxTotalBudget:
                intent.maxTotalBudget !== undefined
                  ? intent.maxTotalBudget
                  : intent.budgetTier && !intent.maxTotalBudget
                  ? null
                  : state.maxTotalBudget ?? null,
              householdGroups: intent.householdGroups
                ? Array.from(new Set([...state.householdGroups, ...intent.householdGroups]))
                : state.householdGroups,
              preferredDestinations:
                intent.preferredDestinations ?? state.preferredDestinations,
              filterByVibes: hasVibeFilter ? true : Boolean(state.filterByVibes),
              filterByBudget: hasBudgetFilter ? true : Boolean(state.filterByBudget),
              filterByDestinations: hasDestFilter ? true : Boolean(state.filterByDestinations),
              lastIntentSummary: intent.moodIntent ?? state.lastIntentSummary ?? null,
            };
          }

          const matches = filterAndRankStays(allStays, nextContext).stays.length;
          const deltaNote =
            matches === 0
              ? ' (0 verified stays match every strict filter—relax one chip above to see options.)'
              : matches !== beforeCount
              ? ` (Filtered page: ${beforeCount} → ${matches} stay${matches === 1 ? '' : 's'}).`
              : ` (${matches} verified match${matches === 1 ? '' : 'es'} on page).`;

          dispatch({
            type: 'APPLY_COPILOT',
            payload: {
              context: nextContext,
              userText: trimmed,
              assistantText: `${intent.explanation}${deltaNote}`,
            },
          });
          setIsLoading(false);
          return;
        }
      }
    } catch {
      // Fallback to deterministic local parser below
    }

    const { updatedContext, explanation } = parseCoPilotQuery(
      trimmed,
      state,
      allStays
    );
    dispatch({
      type: 'APPLY_COPILOT',
      payload: {
        context: updatedContext,
        userText: trimmed,
        assistantText: explanation,
      },
    });
    setIsLoading(false);
  };

  const toggleVoiceInput = () => {
    if (!speechSupported) {
      setVoiceError('Voice input is not supported in this browser. Please type your request.');
      setOpen(true);
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      return;
    }

    setOpen(true);
    setVoiceError(null);
    transcriptRef.current = '';
    submittedFromVoiceRef.current = false;

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) return;

    try {
      const recognition = new Ctor();
      recognition.lang = 'en-IN';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        let fullTranscript = '';
        let hasFinal = false;

        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result?.[0]?.transcript ?? '';
          fullTranscript += text;
          if (result?.isFinal) hasFinal = true;
        }

        const cleaned = fullTranscript.trim();
        if (cleaned) {
          transcriptRef.current = cleaned;
          setInput(cleaned);
        }

        if (hasFinal && cleaned && !submittedFromVoiceRef.current) {
          submittedFromVoiceRef.current = true;
          recognition.stop();
          void handleSubmit(cleaned);
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setVoiceError('Microphone access denied. Enable mic permissions or type below.');
        } else if (event.error === 'no-speech') {
          setVoiceError('No speech detected. Tap the mic and try again.');
        } else if (event.error === 'aborted') {
          // User stopped manually
        } else {
          setVoiceError('Could not capture voice input. Please try again or type below.');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        const pending = transcriptRef.current.trim();
        if (pending && !submittedFromVoiceRef.current) {
          submittedFromVoiceRef.current = true;
          void handleSubmit(pending);
        }
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceError('Voice recognition could not start. Please type your request.');
    }
  };

  return (
    <div className="fixed right-0 bottom-4 left-0 z-40 mx-auto max-w-xl px-4">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="glass-surface mb-2.5 overflow-hidden rounded-3xl p-4 shadow-xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1d1d1f]">
                <Sparkles className="h-3.5 w-3.5 text-[#246a4d]" />
                <span>YourWay Co-Pilot</span>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-black/[0.06] text-[#6e6e73] hover:text-[#1d1d1f]"
                aria-label="Close Co-Pilot"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {state.copilotHistory.length > 0 ? (
              <div className="mb-3 max-h-40 space-y-2 overflow-y-auto pr-1">
                {state.copilotHistory.slice(-4).map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'ml-8 bg-[#1d1d1f] text-white'
                        : 'mr-4 bg-[#f5f5f7] text-[#1d1d1f]'
                    }`}
                  >
                    {msg.text}
                  </div>
                ))}
              </div>
            ) : (
              <div className="mb-3 flex flex-wrap gap-1.5">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => void handleSubmit(s)}
                    className="rounded-full bg-[#f5f5f7] px-3 py-1.5 text-[11px] font-medium text-[#1d1d1f] transition-colors hover:bg-[#eaecef]"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {voiceError && (
              <p className="mb-2 text-[11px] text-[#b42318]">{voiceError}</p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSubmit(input);
              }}
              className="flex items-center gap-2"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  isListening
                    ? 'Listening...'
                    : 'e.g. No ghats, under 4 hours, pure veg...'
                }
                disabled={isLoading}
                className="min-h-[42px] flex-1 rounded-full border border-black/[0.08] bg-white px-4 text-sm text-[#1d1d1f] outline-none placeholder:text-[#86868b] focus:border-black/25 disabled:opacity-60"
              />
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  disabled={isLoading}
                  className={`flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border transition-colors ${
                    isListening
                      ? 'border-[#b42318] bg-[#fef3f2] text-[#b42318]'
                      : 'border-black/[0.08] bg-white text-[#1d1d1f] hover:border-black/25'
                  }`}
                  aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                >
                  {isListening ? (
                    <MicOff className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                </button>
              )}
              <button
                type="submit"
                disabled={isLoading}
                className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-[#1d1d1f] text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                aria-label="Send query"
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowUp className="h-4 w-4" />
                )}
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {!open && (
        <motion.div
          layout
          className="glass-surface mx-auto flex min-h-[50px] w-full items-center justify-between gap-2 rounded-full pl-5 pr-2 shadow-lg"
        >
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex flex-1 items-center gap-2 py-2.5 text-left text-sm text-[#6e6e73]"
          >
            <Sparkles className="h-4 w-4 text-[#246a4d]" />
            Refine with Co-Pilot...
          </button>
          <div className="flex items-center gap-1.5">
            {speechSupported && (
              <button
                type="button"
                onClick={toggleVoiceInput}
                aria-label="Start voice search"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.08] bg-white text-[#1d1d1f] transition-colors hover:border-black/25"
              >
                <Mic className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="rounded-full bg-[#1d1d1f] px-3.5 py-2 text-[11px] font-medium text-white"
            >
              Ask
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
