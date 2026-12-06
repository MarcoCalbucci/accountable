import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { makeContact, mockApi, renderWithApp } from "../test/helpers";
import { Contacts } from "./Contacts";

test("the status filter works together with the search", async () => {
  mockApi({
    "GET /api/contacts": () => ({
      body: {
        items: [
          makeContact({ id: 1, name: "Ann Lee", job_title: "Buyer" }),
          makeContact({ id: 2, name: "Bob Ray", job_title: "Owner" }),
          makeContact({ id: 3, name: "Cat Fox", job_title: "Buyer", status: "customer" }),
        ],
        counts: { all: 3, lead: 2, qualified: 0, customer: 1 },
      },
    }),
  });
  renderWithApp(<Contacts />);
  const names = () => screen.queryAllByRole("link").map((link) => link.textContent);

  await screen.findByText("3 contacts");
  expect(screen.getByRole("button", { name: "All 3" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Qualified 0" })).toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "Lead 2" }));
  expect(names()).toEqual(["Ann Lee", "Bob Ray"]);
  expect(screen.getByText("2 of 3 contacts")).toBeInTheDocument();

  await userEvent.type(screen.getByRole("searchbox"), "buyer");
  expect(names()).toEqual(["Ann Lee"]);
  await userEvent.click(screen.getByRole("button", { name: "Customer 1" }));
  expect(names()).toEqual(["Cat Fox"]);
  await userEvent.click(screen.getByRole("button", { name: "Qualified 0" }));
  expect(screen.getByText("No contacts match 'buyer'.")).toBeInTheDocument();
});
