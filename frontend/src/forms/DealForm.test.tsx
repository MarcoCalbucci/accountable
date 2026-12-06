import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { makeContact, makeDeal, mockApi, renderWithApp } from "../test/helpers";
import { DealForm } from "./DealForm";

const LISTS = {
  "GET /api/organizations": () => ({ body: [{ id: 1, name: "Acme Freight" }] }),
  "GET /api/contacts": () => ({
    body: {
      items: [
        makeContact({ id: 1, name: "Ann Lee" }),
        makeContact({ id: 2, name: "Jane Park", organization_id: 1, organization_name: "Acme Freight" }),
      ],
      counts: {},
    },
  }),
};

async function pick(label: string, option: string) {
  await userEvent.click(await screen.findByRole("combobox", { name: new RegExp(label) }));
  await userEvent.click(await screen.findByRole("option", { name: option }));
}

test("changing the stage fills in its probability, which can still be changed", async () => {
  const fetch = mockApi({ ...LISTS, "PATCH /api/deals/5": () => ({ body: { ...makeDeal({ id: 5 }), stage_changed: false } }) });
  const onClose = vi.fn();
  renderWithApp(<DealForm deal={makeDeal({ id: 5, probability: 15 })} onClose={onClose} />);
  const probability = screen.getByLabelText("Probability");
  expect(probability).toHaveValue("15");
  await pick("Stage", "Negotiation");
  expect(probability).toHaveValue("75");
  await userEvent.clear(probability);
  await userEvent.type(probability, "80");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  const [, init] = fetch.mock.calls.find(([url]) => url === "/api/deals/5")!;
  expect(JSON.parse(String(init!.body))).toMatchObject({ stage: "negotiation", probability: 80 });
});

test("won closes the deal today, at 100%", async () => {
  mockApi(LISTS);
  renderWithApp(<DealForm deal={makeDeal({ id: 5, close_date: "2027-01-10" })} onClose={() => {}} />);
  await pick("Stage", "Won");
  expect(screen.getByLabelText("Probability")).toHaveValue("100");
  expect(screen.getByLabelText("Close date")).toHaveValue("2026-12-06");
  await pick("Stage", "New");
  expect(screen.getByLabelText("Expected close date")).toHaveValue("2027-01-10");
});

test("Save waits for the required fields", async () => {
  mockApi(LISTS);
  renderWithApp(<DealForm stage="proposal" onClose={() => {}} />);
  const save = screen.getByRole("button", { name: "Save" });
  expect(screen.getByLabelText("Probability")).toHaveValue("50");
  expect(save).toBeDisabled();
  await userEvent.type(screen.getByLabelText(/Name/), "Renewal");
  expect(save).toBeDisabled();
  await userEvent.type(screen.getByLabelText(/Value/), "-5");
  expect(save).toBeEnabled();
  await userEvent.click(save);
  expect(await screen.findByText("Enter whole dollars, 0 or more.")).toBeInTheDocument();
});

test("the organization's contacts come first", async () => {
  mockApi(LISTS);
  renderWithApp(<DealForm onClose={() => {}} />);
  await pick("Organization", "Acme Freight");
  await userEvent.click(screen.getByRole("combobox", { name: "Main contact" }));
  const options = await screen.findAllByRole("option");
  expect(options.map((option) => option.textContent)).toEqual(["No main contact", "Jane Park", "Ann Lee"]);
});

test("the backend's messages show under their fields", async () => {
  mockApi({
    ...LISTS,
    "POST /api/deals": () => ({
      status: 422,
      body: { detail: "Check the highlighted fields.", fields: { value: "Enter 999,999,999,999 or less." } },
    }),
  });
  renderWithApp(<DealForm onClose={() => {}} />);
  await userEvent.type(screen.getByLabelText(/Name/), "Renewal");
  await userEvent.type(screen.getByLabelText(/Value/), "$9,999,999,999,999");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Enter 999,999,999,999 or less.")).toBeInTheDocument();
  expect(screen.getByLabelText(/Value/)).toHaveAccessibleDescription("Enter 999,999,999,999 or less.");
});
