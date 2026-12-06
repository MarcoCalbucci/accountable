import { useQueryClient } from "@tanstack/react-query";
import { addMilliseconds, format, parseISO } from "date-fns";
import { keys } from "../api/queries";
import { toInputTime } from "./format";
import { useMeta } from "./stages";

/** A function giving the server's time now, for a date and time field: "2026-12-06T14:30". */
export function useNow(): () => string {
  const meta = useMeta();
  const client = useQueryClient();
  return () => {
    const age = Date.now() - (client.getQueryState(keys.meta)?.dataUpdatedAt ?? Date.now());
    return toInputTime(format(addMilliseconds(parseISO(meta.now.slice(0, 19)), age), "yyyy-MM-dd'T'HH:mm"));
  };
}
