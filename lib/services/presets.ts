export type LastfmTimeRange =
  | '7day'
  | '1month'
  | '3month'
  | '6month'
  | '12month'
  | 'overall';

export const LASTFM_TIME_RANGES: LastfmTimeRange[] = [
  '7day',
  '1month',
  '3month',
  '6month',
  '12month',
  'overall'
];

export const LASTFM_RANGE_LABELS: Record<LastfmTimeRange, string> = {
  '7day': 'Last 7 days',
  '1month': 'Last 30 days',
  '3month': 'Last 90 days',
  '6month': 'Last 180 days',
  '12month': 'Last 365 days',
  overall: 'All time'
};

export function isValidLastfmRange(value: unknown): value is LastfmTimeRange {
  return typeof value === 'string' && (LASTFM_TIME_RANGES as string[]).includes(value);
}
