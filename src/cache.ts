interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

export class MemoryCache {
  readonly #entries = new Map<string, CacheEntry<unknown>>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries = 128,
  ) {}

  get<T>(key: string): T | undefined {
    const entry = this.#entries.get(key);
    if (!entry) {
      return undefined;
    }
    if (entry.expiresAt <= Date.now()) {
      this.#entries.delete(key);
      return undefined;
    }
    this.#entries.delete(key);
    this.#entries.set(key, entry);
    return entry.value as T;
  }

  set<T>(key: string, value: T): void {
    if (this.ttlMs === 0) {
      return;
    }
    this.#entries.delete(key);
    this.#entries.set(key, {
      expiresAt: Date.now() + this.ttlMs,
      value,
    });
    while (this.#entries.size > this.maxEntries) {
      const oldest = this.#entries.keys().next().value as string | undefined;
      if (!oldest) {
        return;
      }
      this.#entries.delete(oldest);
    }
  }
}
