// Many parts of a page ask for the same rows at the same moment. They share one
// request while it is under way. Nothing is kept once it has been answered.
const underWay = new Map<string, Promise<Response>>();

export const sharedFetch: typeof fetch = async (input, init) => {
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();

  if (method !== "GET") {
    // Reads that started before a change must not answer a question asked after it.
    underWay.clear();
    try {
      return await fetch(input, init);
    } finally {
      underWay.clear();
    }
  }

  if (typeof input !== "string" || init?.signal) return fetch(input, init);

  const key = JSON.stringify([input, [...new Headers(init?.headers).entries()]]);
  let request = underWay.get(key);
  if (!request) {
    const started = fetch(input, { ...init, cache: "no-store" });
    const forget = () => {
      if (underWay.get(key) === started) underWay.delete(key);
    };
    started.then(forget, forget);
    underWay.set(key, started);
    request = started;
  }
  return (await request).clone();
};
