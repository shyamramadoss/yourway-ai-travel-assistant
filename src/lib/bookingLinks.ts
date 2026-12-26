import { DestinationCard } from '@/types/travel';

function isSpecificPropertyUrl(url: string | undefined, genericHosts: string[]): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    const hostMatches = genericHosts.some((h) => parsed.hostname === h || parsed.hostname.endsWith(`.${h}`));
    if (!hostMatches) return true;
    const path = parsed.pathname.replace(/\/+$/, '');
    return path.length > 0 && path !== '/';
  } catch {
    return false;
  }
}

export function buildBookingComUrl(stay: Pick<DestinationCard, 'name' | 'destination' | 'outboundLinks'>): string {
  const existing = stay.outboundLinks.bookingComUrl;
  if (isSpecificPropertyUrl(existing, ['booking.com'])) {
    return existing as string;
  }
  const query = `${stay.name}, ${stay.destination}, India`;
  return `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(query)}`;
}

export function buildAirbnbUrl(stay: Pick<DestinationCard, 'name' | 'destination' | 'outboundLinks'>): string {
  const existing = stay.outboundLinks.airbnbUrl;
  if (isSpecificPropertyUrl(existing, ['airbnb.co.in', 'airbnb.com'])) {
    return existing as string;
  }
  const slug = encodeURIComponent(`${stay.destination} India`.replace(/\s+/g, '-'));
  const query = encodeURIComponent(`${stay.name} ${stay.destination}`);
  return `https://www.airbnb.co.in/s/${slug}/homes?query=${query}`;
}
