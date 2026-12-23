export function createReadCache<T>(maxAge: number) {
  let entry: { result: Promise<T>; expires: number } | undefined;

  return {
    read(load: () => Promise<T>): Promise<T> {
      if (entry && entry.expires > Date.now()) return entry.result;
      const pending = {
        expires: Infinity,
        result: load().then(
          (value) => {
            pending.expires = Date.now() + maxAge;
            return value;
          },
          (error) => {
            if (entry === pending) entry = undefined;
            throw error;
          },
        ),
      };
      entry = pending;
      return pending.result;
    },
    set(value: T) {
      entry = { result: Promise.resolve(value), expires: Date.now() + maxAge };
    },
    invalidate() {
      entry = undefined;
    },
  };
}
