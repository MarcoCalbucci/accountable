import { useState } from "react";

/** What to go back to when a dialog closes. A menu is gone by then, so go back to the button that opened it. */
function findOpener(): HTMLElement | null {
  const active = document.activeElement;
  const menuButton = active?.closest("[role=menu]")?.getAttribute("aria-labelledby");
  return menuButton ? document.getElementById(menuButton) : (active as HTMLElement | null);
}

/** For a dialog's onCloseAutoFocus. Radix only does this by itself for a dialog with its own trigger. */
export function useReturnFocus(): (event: Event) => void {
  const [opener] = useState(findOpener);
  return (event) => {
    event.preventDefault();
    opener?.focus();
  };
}
