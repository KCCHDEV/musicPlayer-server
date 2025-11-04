import Redis from "ioredis";

export const createRedisClient = async (url: string): Promise<Redis> => {
  const client = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
  });

  client.on("error", (err) => {
    console.error("[redis] error", err);
  });

  try {
    await client.connect();
  } catch (error) {
    client.disconnect();
    throw error;
  }
  return client;
};
