import { Building2, CircleDollarSign, LayoutDashboard, SquareKanban, Users } from "lucide-react";
import { NavLink } from "react-router";
import styles from "./Shell.module.css";

const PAGES = [
  { to: "/", name: "Dashboard", Icon: LayoutDashboard },
  { to: "/pipeline", name: "Pipeline", Icon: SquareKanban },
  { to: "/deals", name: "Deals", Icon: CircleDollarSign },
  { to: "/contacts", name: "Contacts", Icon: Users },
  { to: "/organizations", name: "Organizations", short: "Orgs", Icon: Building2 },
];

export function Rail() {
  return (
    <nav className={styles.rail} aria-label="Main">
      <div className={styles.logo} aria-hidden>
        A
      </div>
      {PAGES.map(({ to, name, short, Icon }) => (
        <NavLink key={to} to={to} end={to === "/"} className={styles.item} aria-label={name} title={short && name}>
          <Icon size={20} aria-hidden />
          {short ?? name}
        </NavLink>
      ))}
    </nav>
  );
}
