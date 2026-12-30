import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

  it("matches a page for / instead of falling back to not found", () => {
    expect(router.matchRoutes("/").at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("keeps the trading dashboard inside the members-only area", () => {
    const ids = router.matchRoutes("/dashboard").map((m) => m.routeId as string);
    expect(ids).toContain("/_authenticated");
    expect(ids.at(-1)).toBe("/_authenticated/dashboard");
  });

  it("keeps P2P funding inside the members-only area", () => {
    const ids = router.matchRoutes("/p2p-funding").map((m) => m.routeId as string);
    expect(ids).toContain("/_authenticated");
    expect(ids.at(-1)).toBe("/_authenticated/p2p-funding");
  });

  it("keeps home, about, contact, login and sign up open to everyone", () => {
    for (const path of ["/", "/about", "/contact", "/login", "/signup"]) {
      const ids = router.matchRoutes(path).map((m) => m.routeId as string);
      expect(ids).not.toContain("/_authenticated");
      expect(ids.at(-1)).not.toBe(rootRouteId);
    }
  });
});
