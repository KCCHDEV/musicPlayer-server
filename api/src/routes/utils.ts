import type { ApiKeyManager } from '../services/api-key-manager';

/**
 * Get header value from either Headers object or plain object
 */
export const getHeader = (
  headers: Headers | Record<string, string | string[] | undefined>,
  name: string
): string | null => {
  // Check if it's a Headers object
  if (headers instanceof Headers) {
    return headers.get(name);
  }

  // Plain object - check case-insensitive
  const lowerName = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === lowerName) {
      if (Array.isArray(value)) {
        return value[0] ?? null;
      }
      return value ?? null;
    }
  }

  return null;
};

export const assertAuthorized = (
  headers: Headers | Record<string, string | string[] | undefined>,
  apiKeyManager: ApiKeyManager
): void => {
  const apiKey = getHeader(headers, 'x-api-key');
  
  if (!apiKey) {
    throw new Error('Unauthorized: API key required');
  }

  const validation = apiKeyManager.validate(apiKey);
  
  if (!validation.valid) {
    throw new Error(`Unauthorized: ${validation.reason ?? 'Invalid API key'}`);
  }

  // Record usage after successful validation
  apiKeyManager.recordUsage(apiKey);
};
