import { Plus, Search } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./PageHeader.module.css";
import ui from "./ui.module.css";

interface Props {
  title: string;
  /** A count or a date, in a chip beside the title. */
  chip?: string;
  /** Anything else beside the title, such as a stage. */
  badges?: ReactNode;
  /** Buttons and fields, on the right. */
  children?: ReactNode;
}

export function PageHeader({ title, chip, badges, children }: Props) {
  return (
    <header className={styles.header}>
      <title>{`${title} · Accountable`}</title>
      <h1>{title}</h1>
      {chip && <span className={ui.chip}>{chip}</span>}
      {badges}
      <div className={styles.actions}>{children}</div>
    </header>
  );
}

export function SearchBox({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className={styles.search}>
      <Search size={16} aria-hidden />
      <input
        className={ui.input}
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function NewButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={ui.primary} onClick={onClick}>
      <Plus size={18} aria-hidden />
      {label}
    </button>
  );
}
