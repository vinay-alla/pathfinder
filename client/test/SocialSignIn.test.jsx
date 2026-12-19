// The sign-in page must only offer options the server has set up.
import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { api } from "../src/lib/api.js";
import SocialSignIn from "../src/components/SocialSignIn.jsx";

vi.mock("../src/lib/api.js", () => ({ api: vi.fn(), post: vi.fn() }));

const show = () => render(<SocialSignIn mode="signin" onSession={() => {}} onError={() => {}} />);

describe("SocialSignIn", () => {
  beforeEach(() => {
    api.mockReset();
  });

  test("shows nothing, not even the divider, when no option is set up", async () => {
    api.mockResolvedValue({ google: null, apple: null, github: false, email: false });
    const { container } = show();
    await waitFor(() => expect(api).toHaveBeenCalledWith("/auth/providers"));
    expect(container).toBeEmptyDOMElement();
  });

  test("shows only the options that are set up", async () => {
    api.mockResolvedValue({ google: null, apple: null, github: true, email: true });
    show();
    expect(await screen.findByRole("button", { name: "Continue with GitHub" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Email me a sign-in link" })).toBeInTheDocument();
    expect(screen.getByText("or with a password")).toBeInTheDocument();
    expect(screen.queryByText(/Apple|Google|not set up/)).not.toBeInTheDocument();
  });

  test("password sign-in still works alone if the server can't be reached", async () => {
    api.mockRejectedValue(new Error("offline"));
    const { container } = show();
    await waitFor(() => expect(api).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
