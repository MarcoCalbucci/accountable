import { Link } from "react-router";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import ui from "../components/ui.module.css";

export function NotFound({ text = "There's nothing at this address." }: { text?: string }) {
  return (
    <>
      <PageHeader title="Not found" />
      <div className={ui.panel}>
        <EmptyState text={text}>
          <Link to="/">Go to the dashboard</Link>
        </EmptyState>
      </div>
    </>
  );
}
