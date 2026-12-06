import { screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithApp } from "../test/helpers";
import { Funnel } from "./Funnel";

test("bars in stage order, with values, counts and shares", () => {
  renderWithApp(
    <Funnel
      steps={[
        { stage: "new", count: 26, value: 940_000, share: 100 },
        { stage: "qualified", count: 22, value: 812_000, share: 86 },
        { stage: "proposal", count: 17, value: 470_000, share: 50 },
        { stage: "negotiation", count: 13, value: 188_000, share: 20 },
        { stage: "won", count: 1, value: 0, share: 0 },
      ]}
    />,
  );
  const bars = within(screen.getByRole("list", { name: "Sales funnel" })).getAllByRole("listitem");
  expect(bars.map((bar) => bar.textContent)).toEqual([
    "$940,000New26 deals ",
    "$812,000Qualified22 deals86% of New",
    "$470,000Proposal17 deals50% of New",
    "$188,000Negotiation13 deals20% of New",
    "$0Won1 deal0% of New",
  ]);
  const heights = bars.map((bar) => parseFloat(bar.querySelector<HTMLElement>("[style*=height]")!.style.height));
  expect(heights[0]).toBe(220);
  expect(heights[2]).toBe(110);
});
