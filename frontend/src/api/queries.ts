import { QueryClient, notifyManager, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UnreachableError, request } from "./client";
import type {
  ActivityInput,
  Area,
  Contact,
  ContactDetail,
  ContactInput,
  ContactList,
  DashboardFigures,
  Deal,
  DealChanged,
  DealInput,
  DeleteEffect,
  Meta,
  Organization,
  OrganizationDetail,
  OrganizationInput,
  RecordKind,
  StageKey,
  TimelineEntry,
} from "./types";

export const AREAS: Record<RecordKind, Area> = {
  organization: "organizations",
  contact: "contacts",
  deal: "deals",
};

// The first part of each key is its area. A record's own queries are [area, id, ...].
export const keys = {
  meta: ["meta"] as const,
  dashboard: ["dashboard"] as const,
  list: (area: Area) => [area] as const,
  record: (area: Area, id: number) => [area, id] as const,
  timeline: (area: Area, id: number) => [area, id, "timeline"] as const,
  deletePreview: (area: Area, id: number) => [area, id, "delete-preview"] as const,
};

// Tell the page about new data before the browser's next paint, not after it. Otherwise a card that's
// just been dropped would show in its old place for a moment.
notifyManager.setScheduler(queueMicrotask);

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 10_000,
        retryDelay: 500,
        retry: (failures, error) => error instanceof UnreachableError && failures < 2,
      },
    },
  });
}

/**
 * Names, totals and timelines cross every area: renaming a contact shows on deals, and winning a
 * deal shows on the dashboard. So a change refreshes everything but the stages. Only what's on
 * screen is fetched again now, and the rest when it's next opened.
 */
function refresh(client: QueryClient, deleted?: { area: Area; id: number }) {
  if (deleted) {
    // Forget the record, so going back to its page doesn't show it. Its page may still be closing:
    // asking for the record again there would only get an error.
    const queryKey = keys.record(deleted.area, deleted.id);
    void client.invalidateQueries({ queryKey, refetchType: "none" });
    client.removeQueries({ queryKey, type: "inactive" });
  }
  return client.invalidateQueries({
    predicate: ({ queryKey }) =>
      queryKey[0] !== keys.meta[0] && !(deleted && queryKey[0] === deleted.area && queryKey[1] === deleted.id),
  });
}

export function useMetaQuery() {
  // Asked for every minute, so the page notices midnight, and the backend coming back.
  return useQuery({ queryKey: keys.meta, queryFn: () => request<Meta>("GET", "/meta"), refetchInterval: 60_000 });
}

export function useDashboard() {
  return useQuery({ queryKey: keys.dashboard, queryFn: () => request<DashboardFigures>("GET", "/dashboard") });
}

export function useOrganizations() {
  return useQuery({
    queryKey: keys.list("organizations"),
    queryFn: () => request<Organization[]>("GET", "/organizations"),
  });
}

export function useContacts() {
  return useQuery({ queryKey: keys.list("contacts"), queryFn: () => request<ContactList>("GET", "/contacts") });
}

export function useDeals() {
  return useQuery({ queryKey: keys.list("deals"), queryFn: () => request<Deal[]>("GET", "/deals") });
}

function useRecord<T>(area: Area, id: number) {
  return useQuery({ queryKey: keys.record(area, id), queryFn: () => request<T>("GET", `/${area}/${id}`) });
}

export const useOrganization = (id: number) => useRecord<OrganizationDetail>("organizations", id);
export const useContact = (id: number) => useRecord<ContactDetail>("contacts", id);
export const useDeal = (id: number) => useRecord<Deal>("deals", id);

export function useTimeline(area: Area, id: number) {
  return useQuery({
    queryKey: keys.timeline(area, id),
    queryFn: () => request<TimelineEntry[]>("GET", `/${area}/${id}/timeline`),
  });
}

export function useDeletePreview(area: Area, id: number) {
  return useQuery({
    queryKey: keys.deletePreview(area, id),
    queryFn: () => request<DeleteEffect>("GET", `/${area}/${id}/delete-preview`),
    staleTime: 0,
    gcTime: 0,
  });
}

/** Creates a record, or updates it when there's an id. */
function useSave<Input, Output>(path: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: Partial<Input> }) =>
      id === undefined ? request<Output>("POST", path, values) : request<Output>("PATCH", `${path}/${id}`, values),
    onSuccess: () => void refresh(client),
  });
}

export const useSaveOrganization = () => useSave<OrganizationInput, Organization>("/organizations");
export const useSaveContact = () => useSave<ContactInput, Contact>("/contacts");
export const useSaveDeal = () => useSave<DealInput, DealChanged>("/deals");
export const useSaveActivity = () => useSave<ActivityInput, TimelineEntry>("/activities");

export function useDeleteRecord(area: Area, id: number, onDeleted: () => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => request<DeleteEffect>("DELETE", `/${area}/${id}`),
    onSuccess: () => {
      // Leave the record's page first, and don't ask again for a record that's gone.
      onDeleted();
      void refresh(client, { area, id });
    },
  });
}

export function useDeleteActivity() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => request<void>("DELETE", `/activities/${id}`),
    onSuccess: () => void refresh(client),
  });
}

export interface Move {
  id: number;
  stage: StageKey;
  index: number;
  /** The deals as they were before the card moved, to go back to if the save fails. */
  before: Deal[];
}

/** Saves a move the board has already shown. */
export function useMoveDeal(callbacks: { onMoved: (deal: DealChanged) => void; onFailed: (error: Error) => void }) {
  const client = useQueryClient();
  return useMutation({
    mutationKey: ["move"],
    scope: { id: "move" }, // One at a time, so quick moves are saved in the order they were made.
    mutationFn: ({ id, stage, index }: Move) => request<DealChanged>("POST", `/deals/${id}/move`, { stage, index }),
    onSuccess: callbacks.onMoved,
    onError: (error, move) => {
      client.setQueryData(keys.list("deals"), move.before);
      callbacks.onFailed(error);
    },
    onSettled: () => {
      // While another move is waiting, the server's answer would undo it on screen.
      if (client.isMutating({ mutationKey: ["move"] }) === 1) void refresh(client);
    },
  });
}
