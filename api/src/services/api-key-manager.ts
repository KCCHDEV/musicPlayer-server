import { existsSync, readFileSync, writeFileSync, mkdirSync } from "fs";
import { resolve, join } from "path";
import type { ApiKeyConfig, ApiKeyUsage } from "../types/api-keys";

export class ApiKeyManager {
  private readonly configPath: string;
  private readonly usagePath: string;
  private keys: Map<string, ApiKeyConfig> = new Map();
  private usage: Map<string, Map<string, number>> = new Map(); // key -> date -> count

  constructor(configDir: string) {
    this.configPath = resolve(join(configDir, "api-keys.json"));
    this.usagePath = resolve(join(configDir, "api-keys-usage.json"));
    
    // Ensure config directory exists
    mkdirSync(configDir, { recursive: true });
    
    this.loadConfig();
    this.loadUsage();
  }

  private loadConfig(): void {
    if (existsSync(this.configPath)) {
      try {
        const content = readFileSync(this.configPath, "utf-8");
        const configs: ApiKeyConfig[] = JSON.parse(content);
        
        this.keys.clear();
        for (const config of configs) {
          if (config.enabled) {
            this.keys.set(config.key, config);
          }
        }
        
        console.log(`[api-keys] Loaded ${this.keys.size} API keys`);
      } catch (error) {
        console.error(`[api-keys] Failed to load config:`, error);
      }
    } else {
      // Create default config file
      this.createDefaultConfig();
    }
  }

  private loadUsage(): void {
    if (existsSync(this.usagePath)) {
      try {
        const content = readFileSync(this.usagePath, "utf-8");
        const usage: ApiKeyUsage[] = JSON.parse(content);
        
        this.usage.clear();
        for (const item of usage) {
          if (!this.usage.has(item.key)) {
            this.usage.set(item.key, new Map());
          }
          this.usage.get(item.key)!.set(item.date, item.count);
        }
      } catch (error) {
        console.error(`[api-keys] Failed to load usage:`, error);
      }
    }
  }

  private saveConfig(): void {
    try {
      const configs: ApiKeyConfig[] = Array.from(this.keys.values());
      writeFileSync(this.configPath, JSON.stringify(configs, null, 2), "utf-8");
    } catch (error) {
      console.error(`[api-keys] Failed to save config:`, error);
    }
  }

  private saveUsage(): void {
    try {
      const usage: ApiKeyUsage[] = [];
      for (const [key, dates] of this.usage.entries()) {
        for (const [date, count] of dates.entries()) {
          usage.push({ key, date, count });
        }
      }
      writeFileSync(this.usagePath, JSON.stringify(usage, null, 2), "utf-8");
    } catch (error) {
      console.error(`[api-keys] Failed to save usage:`, error);
    }
  }

  private createDefaultConfig(): void {
    const defaultKeys: ApiKeyConfig[] = [
      {
        key: "dev-key-123",
        name: "Development Key",
        description: "Default development API key",
        requestsPerDay: 1000,
        enabled: true,
        createdAt: new Date().toISOString(),
      },
    ];
    
    writeFileSync(this.configPath, JSON.stringify(defaultKeys, null, 2), "utf-8");
    this.loadConfig();
  }

  private getTodayDate(): string {
    return new Date().toISOString().split("T")[0];
  }

  validate(key: string): { valid: boolean; reason?: string } {
    // If no keys configured, allow all
    if (this.keys.size === 0) {
      return { valid: true };
    }

    const config = this.keys.get(key);
    if (!config) {
      return { valid: false, reason: "Invalid API key" };
    }

    if (!config.enabled) {
      return { valid: false, reason: "API key is disabled" };
    }

    // Check rate limit
    const today = this.getTodayDate();
    const todayUsage = this.usage.get(key)?.get(today) ?? 0;
    
    if (todayUsage >= config.requestsPerDay) {
      return {
        valid: false,
        reason: `Rate limit exceeded. ${config.requestsPerDay} requests per day allowed.`,
      };
    }

    return { valid: true };
  }

  recordUsage(key: string): void {
    if (this.keys.size === 0) {
      return; // No keys configured
    }

    const config = this.keys.get(key);
    if (!config) {
      return;
    }

    const today = this.getTodayDate();
    
    if (!this.usage.has(key)) {
      this.usage.set(key, new Map());
    }
    
    const currentCount = this.usage.get(key)!.get(today) ?? 0;
    this.usage.get(key)!.set(today, currentCount + 1);
    
    // Update last used
    config.lastUsed = new Date().toISOString();
    this.saveConfig();
    this.saveUsage();
  }

  getUsage(key: string, date?: string): number {
    const targetDate = date ?? this.getTodayDate();
    return this.usage.get(key)?.get(targetDate) ?? 0;
  }

  getConfig(key: string): ApiKeyConfig | undefined {
    return this.keys.get(key);
  }

  getAllConfigs(): ApiKeyConfig[] {
    return Array.from(this.keys.values());
  }

  getUsageStats(key: string): { today: number; limit: number; remaining: number } {
    const config = this.keys.get(key);
    if (!config) {
      return { today: 0, limit: 0, remaining: 0 };
    }

    const today = this.getTodayDate();
    const todayUsage = this.getUsage(key, today);
    
    return {
      today: todayUsage,
      limit: config.requestsPerDay,
      remaining: Math.max(0, config.requestsPerDay - todayUsage),
    };
  }
}
