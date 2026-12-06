import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { Tooltip } from "radix-ui";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { Toaster } from "sonner";
import { vi } from "vitest";
import type { Contact, Deal, Meta } from "../api/types";
import { MetaContext } from "../lib/stages";

export const META: Meta = {
  today: "2026-12-06",
  now: "2026-12-06T14:30:00+01:00",
  stages: [
    { key: "new", name: "New", probability: 10, open: true },
    { key: "qualified", name: "Qualified", probability: 25, open: true },
    { key: "proposal", name: "Proposal", probability: 50, open: true },
    { key: "negotiation", name: "Negotiation", probability: 75, open: true },
    { key: "won", name: "Won", probability: 100, open: false },
    { key: "lost", name: "Lost", probability: 0, open: false },
  ],
};

export function makeDeal(values: Partial<Deal> & { id: number }): Deal {
  return {
    name: `Deal ${values.id}`,
    organization_id: null,
    organization_name: null,
    main_contact_id: null,
    main_contact_name: null,
    stage: "new",
    value: 1000,
    probability: 10,
    set_by_hand: false,
    expected_revenue: 100,
    close_date: null,
    days_late: 0,
    recently_closed: false,
    position: 0,
    ...values,
  };
}

export function makeContact(values: Partial<Contact> & { id: number }): Contact {
  return {
    name: `Contact ${values.id}`,
    email: null,
    phone: null,
    job_title: null,
    organization_id: null,
    organization_name: null,
    status: "lead",
    ...values,
  };
}

export function renderWithApp(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <MetaContext value={META}>
          <Tooltip.Provider>{ui}</Tooltip.Provider>
        </MetaContext>
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  );
  return client;
}

type Answer = { status?: number; body: unknown } | Promise<{ status?: number; body: unknown }>;

/** Stands in for the backend. Answers are by method and path, such as "GET /api/deals". */
export function mockApi(answers: Record<string, () => Answer>) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    const call = `${init?.method ?? "GET"} ${String(url)}`;
    const answer = answers[call];
    if (!answer) throw new Error(`No answer for ${call}`);
    const { status = 200, body } = await answer();
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  });
}
