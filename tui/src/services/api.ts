interface ApiClientOptions {
  baseUrl: string;
  apiKey?: string;
}

export const createApiClient = ({ baseUrl, apiKey }: ApiClientOptions) => {
  const headers: Record<string, string> = {};
  if (apiKey) {
    headers["X-Api-Key"] = apiKey;
  }

  const summary = async (): Promise<Record<string, unknown>> => {
    const response = await fetch(`${baseUrl}/v1/metrics/summary`, { headers });
    if (!response.ok) {
      throw new Error(`Failed to load summary (${response.status})`);
    }
    return (await response.json()) as Record<string, unknown>;
  };

  return {
    summary,
  };
};
