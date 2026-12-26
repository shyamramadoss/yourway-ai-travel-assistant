'use client';

import { motion } from 'framer-motion';
import {
  Bookmark,
  Car,
  ExternalLink,
  MessageCircle,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { DestinationCard } from '@/types/travel';
import { buildAirbnbUrl, buildBookingComUrl } from '@/lib/bookingLinks';
import { SuitabilityGrid } from './SuitabilityGrid';

interface StayCardProps {
  stay: DestinationCard;
  whyItFitsBadge: string;
  isSaved: boolean;
  isLiked: boolean;
  onToggleSave: () => void;
  onToggleLike: () => void;
  onReject: () => void;
  onTooFar: () => void;
}

export function StayCard({
  stay,
  whyItFitsBadge,
  isSaved,
  isLiked,
  onToggleSave,
  onToggleLike,
  onReject,
  onTooFar,
}: StayCardProps) {
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
      transition={{ type: 'spring', stiffness: 320, damping: 30 }}
      className="apple-card overflow-hidden rounded-3xl"
    >
      {/* Photo & Header Overlay */}
      <div className="relative h-56 w-full overflow-hidden bg-[#f5f5f7] sm:h-64">
        <img
          src={stay.photos[0]}
          alt={stay.name}
          className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.02]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />

        {/* Trust Metadata Pill */}
        <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-medium text-[#1d1d1f] shadow-sm backdrop-blur-md">
          <ShieldCheck className="h-3.5 w-3.5 text-[#246a4d]" />
          <span>
            Verified via {stay.verification.source} •{' '}
            {stay.verification.verifiedMonthYear}
          </span>
        </div>

        {/* Title & Key Stats */}
        <div className="absolute right-4 bottom-4 left-4 flex items-end justify-between gap-3 text-white">
          <div>
            <p className="text-xs font-medium tracking-wide text-white/85 uppercase">
              {stay.destination}
            </p>
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              {stay.name}
            </h2>
          </div>
          <div className="shrink-0 text-right tabular-nums">
            <p className="text-sm font-semibold">{stay.nightlyEstimate}</p>
            <p className="text-[11px] text-white/80">
              {stay.driveTimeHours}h • {stay.distanceKm} km
            </p>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="space-y-5 p-5 sm:p-6">
        {/* Dynamic "Why It Fits Your Family" Badge */}
        <div className="rounded-2xl bg-[#f5f5f7] px-3.5 py-2.5 text-xs font-medium text-[#1d1d1f] sm:text-[13px]">
          <span className="mr-1.5 text-[#246a4d]">Why it fits:</span>
          {whyItFitsBadge}
        </div>

        <p className="text-sm leading-relaxed text-[#6e6e73]">{stay.summary}</p>

        {/* 6 Core Suitability Attributes */}
        <SuitabilityGrid suitability={stay.suitability} />

        {/* Lightweight Reactions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={onToggleSave}
              className={`flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-all ${
                isSaved
                  ? 'bg-[#1d1d1f] text-white'
                  : 'border border-black/10 bg-white text-[#1d1d1f] hover:border-black/25'
              }`}
            >
              <Bookmark
                className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`}
              />
              {isSaved ? 'Saved' : 'Save'}
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={onToggleLike}
              className={`flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors ${
                isLiked
                  ? 'bg-[#ebf5f0] text-[#246a4d]'
                  : 'border border-black/[0.08] bg-white text-[#6e6e73] hover:text-[#1d1d1f]'
              }`}
            >
              <ThumbsUp className={`h-3.5 w-3.5 ${isLiked ? 'fill-current' : ''}`} />
              {isLiked ? 'Liked' : 'Like'}
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={onReject}
              className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3.5 text-xs font-medium text-[#6e6e73] transition-colors hover:text-[#1d1d1f]"
            >
              <ThumbsDown className="h-3.5 w-3.5" />
              Not for us
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={onTooFar}
              className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3.5 text-xs font-medium text-[#6e6e73] transition-colors hover:text-[#1d1d1f]"
            >
              <Car className="h-3.5 w-3.5" />
              Too far
            </motion.button>
          </div>
        </div>

        {/* Outbound Booking Handoff */}
        <div className="flex flex-wrap gap-2 pt-1">
          {stay.outboundLinks.bookingComUrl && (
            <a
              href={buildBookingComUrl(stay)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#f5f5f7] px-3.5 text-xs font-medium text-[#1d1d1f] transition-colors hover:bg-[#eaecef]"
            >
              Check on Booking.com
              <ExternalLink className="h-3 w-3 text-[#6e6e73]" />
            </a>
          )}
          {stay.outboundLinks.airbnbUrl && (
            <a
              href={buildAirbnbUrl(stay)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#f5f5f7] px-3.5 text-xs font-medium text-[#1d1d1f] transition-colors hover:bg-[#eaecef]"
            >
              Check on Airbnb
              <ExternalLink className="h-3 w-3 text-[#6e6e73]" />
            </a>
          )}
          {stay.outboundLinks.whatsappNumber && (
            <a
              href={`https://wa.me/${stay.outboundLinks.whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#ebf5f0] px-3.5 text-xs font-medium text-[#246a4d] transition-colors hover:bg-[#dcf0e6]"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp Property
            </a>
          )}
        </div>
      </div>
    </motion.article>
  );
}
