'use client';

import { Suspense, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ExternalLink, MessageCircle, ShieldCheck } from 'lucide-react';
import destinationsRaw from '@/data/destinations.json';
import { DestinationCard } from '@/types/travel';
import { buildAirbnbUrl, buildBookingComUrl } from '@/lib/bookingLinks';
import { SuitabilityGrid } from '@/components/feed/SuitabilityGrid';

const allStays = destinationsRaw as DestinationCard[];

function ShortlistContent() {
  const params = useSearchParams();
  const idsParam = params.get('ids') ?? '';

  const stays = useMemo(() => {
    const ids = idsParam
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);
    if (ids.length === 0) return [];
    return ids
      .map((id) => allStays.find((s) => s.id === id))
      .filter((s): s is DestinationCard => Boolean(s));
  }, [idsParam]);

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/"
              className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#6e6e73] hover:text-[#1d1d1f]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Discovery
            </Link>
            <h1 className="text-2xl font-semibold tracking-tight text-[#1d1d1f] sm:text-3xl">
              Co-Decider Comparison
            </h1>
            <p className="mt-1 text-sm text-[#6e6e73]">
              Only the verified dealbreakers side-by-side—approve or veto in
              under 60 seconds.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ebf5f0] px-3.5 py-1.5 text-xs font-medium text-[#246a4d]">
            <ShieldCheck className="h-4 w-4" />
            Read-only verified shortlist
          </div>
        </div>

        {stays.length === 0 ? (
          <div className="apple-card rounded-3xl p-10 text-center">
            <p className="text-sm text-[#6e6e73]">
              No shortlisted stays found in this link.
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[#1d1d1f] px-5 text-xs font-medium text-white"
            >
              Start a new shortlist
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {stays.map((stay) => (
              <div
                key={stay.id}
                className="apple-card flex flex-col overflow-hidden rounded-3xl"
              >
                <div className="relative h-44 w-full bg-[#f5f5f7]">
                  <img
                    src={stay.photos[0]}
                    alt={stay.name}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                  <div className="absolute right-4 bottom-3 left-4 flex items-end justify-between text-white">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-white/85">
                        {stay.destination}
                      </p>
                      <h2 className="text-lg font-semibold">{stay.name}</h2>
                    </div>
                    <div className="text-right text-xs tabular-nums">
                      <p className="font-semibold">{stay.nightlyEstimate}</p>
                      <p className="text-white/80">{stay.driveTimeHours}h drive</p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div>
                    <p className="mb-3 text-[11px] font-medium text-[#6e6e73]">
                      Verified via {stay.verification.source} •{' '}
                      {stay.verification.verifiedMonthYear}
                    </p>
                    <SuitabilityGrid suitability={stay.suitability} compact />
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-black/[0.06] pt-4">
                    {stay.outboundLinks.bookingComUrl && (
                      <a
                        href={buildBookingComUrl(stay)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#f5f5f7] px-3.5 text-xs font-medium text-[#1d1d1f]"
                      >
                        Booking.com
                        <ExternalLink className="h-3 w-3 text-[#6e6e73]" />
                      </a>
                    )}
                    {stay.outboundLinks.airbnbUrl && (
                      <a
                        href={buildAirbnbUrl(stay)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#f5f5f7] px-3.5 text-xs font-medium text-[#1d1d1f]"
                      >
                        Airbnb
                        <ExternalLink className="h-3 w-3 text-[#6e6e73]" />
                      </a>
                    )}
                    {stay.outboundLinks.whatsappNumber && (
                      <a
                        href={`https://wa.me/${stay.outboundLinks.whatsappNumber}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#ebf5f0] px-3.5 text-xs font-medium text-[#246a4d]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp Property
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ShortlistPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-[#6e6e73]">
          Loading shortlist...
        </div>
      }
    >
      <ShortlistContent />
    </Suspense>
  );
}
