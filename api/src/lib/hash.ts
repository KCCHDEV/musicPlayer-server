import { createHash } from 'crypto';

export const trackIdFromUrl = (url: string): string => {
  return createHash('sha256').update(url).digest('hex');
};
