import { DestinationCard } from '@/types/travel';

export function formatWhatsAppShortlist(
  stays: DestinationCard[],
  shareUrl: string
): string {
  const header = `Verified Family Shortlist (from Bengaluru)\n${stays.length} option${
    stays.length > 1 ? 's' : ''
  } checked for safety & comfort:\n`;

  const body = stays
    .map((s, idx) => {
      return [
        `\n${idx + 1}. ${s.name} — ${s.destination}`,
        `   Drive: ${s.driveTimeHours} hrs (${s.distanceKm} km) | Est: ${s.nightlyEstimate}/night`,
        `   • Pool: ${s.suitability.poolSafety}`,
        `   • Stairs/Lift: ${s.suitability.stairsAndLift}`,
        `   • Ghat Roads: ${s.suitability.ghatRoads}`,
        `   • Last Mile: ${s.suitability.lastMileRoad}`,
        `   • Medical: ${s.suitability.nearestMedical}`,
        `   • Kitchen: ${s.suitability.kitchenFood}`,
        `   Verified: ${s.verification.source} (${s.verification.verifiedMonthYear})`,
      ].join('\n');
    })
    .join('\n');

  const footer = `\n\nCompare side-by-side in 60s:\n${shareUrl}`;
  return `${header}${body}${footer}`;
}
