// Google's sign-in review and our users rely on these statements being on the page.
import { expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Privacy from "../src/pages/Privacy.jsx";

test("privacy policy covers sign-in data, AI sharing and deletion", () => {
  render(<Privacy />, { wrapper: MemoryRouter });
  expect(screen.getByRole("heading", { level: 1, name: "Privacy policy" })).toBeInTheDocument();
  for (const name of ["What we store", "Who can see it", "AI features", "Keeping and deleting your data"]) expect(screen.getByRole("heading", { name })).toBeInTheDocument();
  expect(screen.getByText(/human reviewers may read it/)).toBeInTheDocument();
  expect(document.title).toContain("Privacy policy");
});
