import { afterEach, describe, expect, it, vi } from "vitest";
import { sharedFetch } from "@/lib/shared-fetch";

const URL_A = "https://example.test/rows";

describe("sharedFetch", () => {
  afterEach(() => vi.unstubAllGlobals());

  function stub() {
    let count = 0;
    const mock = vi.fn(async () => {
      const id = ++count;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return new Response(String(id));
    });
    vi.stubGlobal("fetch", mock);
    return mock;
  }
  const read = async (headers?: HeadersInit) => (await sharedFetch(URL_A, { headers })).text();

  it("shares one request between reads made together, and asks again later", async () => {
    const mock = stub();
    expect(await Promise.all([read(), read(), read()])).toEqual(["1", "1", "1"]);
    expect(await read()).toBe("2");
    expect(mock).toHaveBeenCalledTimes(2);
  });

  it("never shares between two people", async () => {
    stub();
    expect(await Promise.all([read({ Authorization: "a" }), read({ Authorization: "b" })])).toEqual(["1", "2"]);
  });

  it("reads again after a change", async () => {
    stub();
    const before = read();
    const change = sharedFetch(URL_A, { method: "PATCH" });
    const after = read();
    expect(await before).toBe("1");
    await change;
    expect(await after).toBe("3");
  });
});
