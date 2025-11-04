import { assertAuthorized } from './utils';
import type { ElysiaInstance } from '../types';

export const registerMetricsRoutes = (app: ElysiaInstance): void => {
  app.get('/v1/metrics/summary', ({ headers, services }) => {
    assertAuthorized(headers, services.apiKeyManager);
    return services.metrics.summary();
  });

  app.get('/v1/metrics/ingest/recent', ({ headers, services }) => {
    assertAuthorized(headers, services.apiKeyManager);
    return services.metrics.recentIngest();
  });

  app.get('/v1/metrics/playback/active', ({ headers, services }) => {
    assertAuthorized(headers, services.apiKeyManager);
    return services.metrics.activePlayback();
  });

  app.get('/v1/metrics/queues/top', ({ headers, services }) => {
    assertAuthorized(headers, services.apiKeyManager);
    return services.metrics.topQueues();
  });
};
