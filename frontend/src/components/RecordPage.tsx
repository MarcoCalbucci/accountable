import { Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { useParams } from "react-router";
import { ApiError } from "../api/client";
import { NotFound } from "../pages/NotFound";
import { PageHeader } from "./PageHeader";
import { PageSkeleton } from "./Skeleton";
import ui from "./ui.module.css";

/** Shows a record once its query has it, or that it doesn't exist. */
export function Loaded<T>({ query, children }: { query: { data?: T; error: Error | null }; children: (data: T) => ReactNode }) {
  if (query.error instanceof ApiError) return <NotFound text={query.error.status === 404 ? query.error.message : undefined} />;
  if (query.data === undefined) return <PageSkeleton />;
  return children(query.data);
}

/** The id in the page's address. Anything that isn't a whole number gets the not-found page. */
export function WithId({ children }: { children: (id: number) => ReactNode }) {
  const { id = "" } = useParams();
  return /^[1-9]\d{0,14}$/.test(id) ? children(Number(id)) : <NotFound />;
}

interface HeaderProps {
  title: string;
  badges?: ReactNode;
  onEdit: () => void;
  onDelete: () => void;
}

export function RecordHeader({ title, badges, onEdit, onDelete }: HeaderProps) {
  return (
    <PageHeader title={title} badges={badges}>
      <button type="button" className={ui.quiet} onClick={onEdit}>
        <Pencil size={15} aria-hidden /> Edit
      </button>
      <button type="button" className={ui.quiet} onClick={onDelete}>
        <Trash2 size={15} aria-hidden /> Delete
      </button>
    </PageHeader>
  );
}

/** One fact about a record, inside a <dl>. Nothing shows as a dash. */
export function Fact({ label, className, children }: { label: string; className?: string; children?: ReactNode }) {
  return (
    <div>
      <dt className={ui.label}>{label}</dt>
      <dd className={className}>{children || "–"}</dd>
    </div>
  );
}
