import { NextRequest, NextResponse } from 'next/server';
import {
  BudgetTier,
  Dealbreakers,
  FamilyContextState,
  HouseholdGroup,
  Vibe,
} from '@/types/travel';

const VALID_VIBES: Vibe[] = [
  'Nature & Estates',
  'Calm Beach',
  'Wildlife',
  'Heritage',
];
const VALID_BUDGETS: BudgetTier[] = ['budget', 'mid', 'premium'];
const VALID_HOUSEHOLDS: HouseholdGroup[] = [
  'toddlers',
  'kids',
  'teens',
  'elders',
];
const VALID_MAX_HOURS: Array<3 | 5 | 7> = [3, 5, 7];

interface CopilotRequestBody {
  message: string;
  context: FamilyContextState;
  availableDestinations?: string[];
}

interface ParsedIntent {
  dealbreakers?: Partial<Dealbreakers>;
  vibes?: Vibe[];
  replaceVibes?: boolean;
  budgetTier?: BudgetTier | null;
  tripDays?: number | null;
  maxTotalBudget?: number | null;
  travelMonth?: number | null;
  householdGroups?: HouseholdGroup[];
  preferredDestinations?: string[];
  clearSoftFilters?: boolean;
  moodIntent?: string | null;
  explanation: string;
}

function sanitizeIntent(raw: unknown, current: FamilyContextState): ParsedIntent | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const dealbreakers: Partial<Dealbreakers> = {};
  if (obj.dealbreakers && typeof obj.dealbreakers === 'object') {
    const d = obj.dealbreakers as Record<string, unknown>;
    // AI can tighten safety dealbreakers (false -> true), never weaken existing true flags
    if (d.noStairs === true) dealbreakers.noStairs = true;
    if (d.fencedPool === true) dealbreakers.fencedPool = true;
    if (d.noGhats === true) dealbreakers.noGhats = true;
    if (d.pureVeg === true) dealbreakers.pureVeg = true;
    if (
      typeof d.maxDriveHours === 'number' &&
      VALID_MAX_HOURS.includes(d.maxDriveHours as 3 | 5 | 7)
    ) {
      // Only tighten drive time or match existing limit
      if (d.maxDriveHours <= current.dealbreakers.maxDriveHours) {
        dealbreakers.maxDriveHours = d.maxDriveHours as 3 | 5 | 7;
      }
    }
  }

  const vibes = Array.isArray(obj.vibes)
    ? obj.vibes.filter((v): v is Vibe => typeof v === 'string' && VALID_VIBES.includes(v as Vibe))
    : undefined;

  const replaceVibes = typeof obj.replaceVibes === 'boolean' ? obj.replaceVibes : false;

  const budgetTier =
    obj.budgetTier === null
      ? undefined
      : typeof obj.budgetTier === 'string' && VALID_BUDGETS.includes(obj.budgetTier as BudgetTier)
      ? (obj.budgetTier as BudgetTier)
      : undefined;

  const tripDays =
    typeof obj.tripDays === 'number' && Number.isFinite(obj.tripDays) && obj.tripDays >= 1 && obj.tripDays <= 14
      ? Math.round(obj.tripDays)
      : undefined;

  const maxTotalBudget =
    typeof obj.maxTotalBudget === 'number' &&
    Number.isFinite(obj.maxTotalBudget) &&
    obj.maxTotalBudget >= 1000 &&
    obj.maxTotalBudget <= 500000
      ? Math.round(obj.maxTotalBudget)
      : undefined;

  const travelMonth =
    typeof obj.travelMonth === 'number' &&
    Number.isInteger(obj.travelMonth) &&
    obj.travelMonth >= 1 &&
    obj.travelMonth <= 12
      ? obj.travelMonth
      : undefined;

  const householdGroups = Array.isArray(obj.householdGroups)
    ? obj.householdGroups.filter(
        (g): g is HouseholdGroup =>
          typeof g === 'string' && VALID_HOUSEHOLDS.includes(g as HouseholdGroup)
      )
    : undefined;

  const preferredDestinations = Array.isArray(obj.preferredDestinations)
    ? obj.preferredDestinations
        .filter((dest): dest is string => typeof dest === 'string' && dest.trim().length > 0)
        .slice(0, 5)
    : undefined;

  const clearSoftFilters = obj.clearSoftFilters === true;

  const moodIntent =
    typeof obj.moodIntent === 'string' && obj.moodIntent.trim().length > 0
      ? obj.moodIntent.trim().slice(0, 100)
      : undefined;

  const explanation =
    typeof obj.explanation === 'string' && obj.explanation.trim().length > 0
      ? obj.explanation.trim()
      : 'Updated your YourWay filters while keeping your strict family safety constraints intact.';

  return {
    dealbreakers: Object.keys(dealbreakers).length > 0 ? dealbreakers : undefined,
    vibes: vibes && vibes.length > 0 ? vibes : undefined,
    replaceVibes,
    budgetTier,
    tripDays,
    maxTotalBudget,
    travelMonth,
    householdGroups:
      householdGroups && householdGroups.length > 0 ? householdGroups : undefined,
    preferredDestinations:
      preferredDestinations && preferredDestinations.length > 0
        ? preferredDestinations
        : undefined,
    clearSoftFilters,
    moodIntent,
    explanation,
  };
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { fallback: true, reason: 'GEMINI_API_KEY is not configured' },
      { status: 503 }
    );
  }

  let body: CopilotRequestBody;
  try {
    body = (await req.json()) as CopilotRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const message = body?.message?.trim();
  const context = body?.context;
  if (!message || !context) {
    return NextResponse.json(
      { error: 'Missing message or context' },
      { status: 400 }
    );
  }

  const recentHistory = (context.copilotHistory ?? [])
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
    .join('\n');

  const systemPrompt = [
    'You are the YourWay AI Travel Co-Pilot for family trips departing from Bengaluru.',
    'Extract structured travel intent from the user message and conversation history.',
    'Return ONLY valid JSON with this exact shape (no markdown fences):',
    '{',
    '  "dealbreakers": { "noStairs"?: boolean, "fencedPool"?: boolean, "noGhats"?: boolean, "pureVeg"?: boolean, "maxDriveHours"?: 3 | 5 | 7 },',
    '  "vibes"?: Array<"Nature & Estates" | "Calm Beach" | "Wildlife" | "Heritage">,',
    '  "replaceVibes"?: boolean,',
    '  "budgetTier"?: "budget" | "mid" | "premium",',
    '  "tripDays"?: number,',
    '  "maxTotalBudget"?: number,',
    '  "travelMonth"?: number, // 1-12 if user specifies a month; omit if not mentioned',
    '  "householdGroups"?: Array<"toddlers" | "kids" | "teens" | "elders">,',
    '  "preferredDestinations"?: string[],',
    '  "clearSoftFilters"?: boolean,',
    '  "moodIntent"?: string,',
    '  "explanation": string',
    '}',
    'Strict rules:',
    '- NEVER weaken or disable existing true safety dealbreakers (noStairs, fencedPool, noGhats, pureVeg, maxDriveHours).',
    '- Set noGhats=true if the user mentions avoiding ghats, hairpin bends, winding roads, steep hills, motion sickness, or wanting flat highways.',
    '- Set replaceVibes=true when the user asks to switch/focus on a specific new vibe (e.g. "calm beach instead", "surrounded by nature").',
    '- Extract tripDays (e.g. 3 for "3-day trip") and maxTotalBudget in INR (e.g. 15000 for "within ₹15,000").',
    '- Extract travelMonth (1=Jan ... 12=Dec) ONLY when explicitly mentioned; never assume a month.',
    '- Set clearSoftFilters=true only when user explicitly asks to clear/reset filters or show all stays.',
    '- Include a concise moodIntent summary (e.g. "Burned out • peaceful 3-day nature family trip").',
    '- Only use destination names from the provided Available verified destinations list when setting preferredDestinations.',
    '- NEVER fabricate destinations, properties, prices, or availability.',
    '- Clearly state if any pricing or travel time is an estimate.',
    '- Keep explanation concise (1-2 sentences) and mention how the feed is being filtered.',
  ].join('\n');

  const userPrompt = [
    `Current context: ${JSON.stringify({
      householdGroups: context.householdGroups,
      dealbreakers: context.dealbreakers,
      vibes: context.vibes,
      budgetTier: context.budgetTier,
      tripDays: context.tripDays,
      maxTotalBudget: context.maxTotalBudget,
      preferredDestinations: context.preferredDestinations,
    })}`,
    body.availableDestinations?.length
      ? `Available verified destinations: ${body.availableDestinations.join(', ')}`
      : '',
    recentHistory ? `Recent conversation:\n${recentHistory}` : '',
    `Latest user message: ${message}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      return NextResponse.json(
        { fallback: true, reason: `Gemini API returned ${res.status}` },
        { status: 502 }
      );
    }

    const data = await res.json();
    const rawText: string | undefined =
      data?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawText) {
      return NextResponse.json(
        { fallback: true, reason: 'Empty Gemini response' },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawText);
    const sanitized = sanitizeIntent(parsed, context);

    if (!sanitized) {
      return NextResponse.json(
        { fallback: true, reason: 'Invalid structured intent' },
        { status: 502 }
      );
    }

    return NextResponse.json({
      source: 'gemini',
      intent: sanitized,
    });
  } catch {
    return NextResponse.json(
      { fallback: true, reason: 'Gemini request failed' },
      { status: 502 }
    );
  }
}
