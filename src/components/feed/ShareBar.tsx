'use client';

import { motion } from 'framer-motion';
import { Copy, Link2, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { DestinationCard } from '@/types/travel';
import { formatWhatsAppShortlist } from '@/lib/whatsappFormatter';

interface ShareBarProps {
  savedStays: DestinationCard[];
  onNotify: (msg: string) => void;
}

export function ShareBar({ savedStays, onNotify }: ShareBarProps) {
  if (savedStays.length === 0) return null;

  const ids = savedStays.map((s) => s.id).join(',');
  const sharePath = `/shortlist?ids=${encodeURIComponent(ids)}`;

  const handleCopyWhatsApp = async () => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : '';
    const text = formatWhatsAppShortlist(savedStays, `${origin}${sharePath}`);
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Copied for WhatsApp');
    } catch {
      onNotify('Could not copy — please copy link instead');
    }
  };

  const handleCopyLink = async () => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : '';
    try {
      await navigator.clipboard.writeText(`${origin}${sharePath}`);
      onNotify('Shortlist link copied');
    } catch {
      onNotify('Could not copy link');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="apple-card flex flex-col gap-3 rounded-3xl p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div>
        <p className="text-sm font-semibold text-[#1d1d1f]">
          {savedStays.length} stay{savedStays.length > 1 ? 's' : ''} shortlisted
        </p>
        <p className="text-xs text-[#6e6e73]">
          Share a 60-second Co-Decider comparison with your spouse or parents.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={handleCopyWhatsApp}
          className="flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#1d1d1f] px-4 text-xs font-medium text-white transition-opacity hover:opacity-90"
        >
          <Copy className="h-3.5 w-3.5" />
          Copy for WhatsApp
        </button>

        <button
          onClick={handleCopyLink}
          className="flex min-h-[42px] items-center gap-1.5 rounded-full border border-black/10 bg-white px-3.5 text-xs font-medium text-[#1d1d1f] hover:border-black/25"
        >
          <Link2 className="h-3.5 w-3.5" />
          Copy Link
        </button>

        <Link
          href={sharePath}
          className="flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#f5f5f7] px-3.5 text-xs font-medium text-[#1d1d1f] hover:bg-[#eaecef]"
        >
          Preview
          <ExternalLink className="h-3 w-3 text-[#6e6e73]" />
        </Link>
      </div>
    </motion.div>
  );
}
