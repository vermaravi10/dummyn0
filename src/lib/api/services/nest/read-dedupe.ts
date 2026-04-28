type CacheEntry<T> = {
  value: T;
  at: number;
};

export type ReadDedupe<T> = {
  run: (key: string, fetcher: () => Promise<T>) => Promise<T>;
  clear: (key?: string) => void;
};

export const createReadDedupe = <T>(
  dedupeWindowMs = 1200
): ReadDedupe<T> => {
  const inFlight = new Map<string, Promise<T>>();
  const cache = new Map<string, CacheEntry<T>>();

  const run = async (key: string, fetcher: () => Promise<T>) => {
    const now = Date.now();
    const cached = cache.get(key);
    if (cached && now - cached.at < dedupeWindowMs) {
      return cached.value;
    }

    const running = inFlight.get(key);
    if (running) {
      return running;
    }

    const request = (async () => {
      const value = await fetcher();
      cache.set(key, { value, at: Date.now() });
      return value;
    })();
    inFlight.set(key, request);
    try {
      return await request;
    } finally {
      inFlight.delete(key);
    }
  };

  const clear = (key?: string) => {
    if (typeof key === "string") {
      inFlight.delete(key);
      cache.delete(key);
      return;
    }
    inFlight.clear();
    cache.clear();
  };

  return { run, clear };
};

