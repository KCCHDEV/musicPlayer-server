export interface ApiKeyConfig {
  key: string;
  name: string;
  description?: string;
  requestsPerDay: number;
  enabled: boolean;
  createdAt: string;
  lastUsed?: string;
}

export interface ApiKeyUsage {
  key: string;
  date: string; // YYYY-MM-DD
  count: number;
}
