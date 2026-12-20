// Shared UI building blocks: buttons, notes, selects, the accessible modal and the error boundary.
import { useState } from "react";
import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ErrorNote, LoadingButton, MockNote, PageHeader, ProgressBar, Select } from "../src/components/ui.jsx";
import Modal from "../src/components/Modal.jsx";
import ErrorBoundary from "../src/components/ErrorBoundary.jsx";

describe("ui primitives", () => {
  test("LoadingButton disables itself and swaps its label while loading", async () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <LoadingButton loading={false} loadingText="Saving..." onClick={onClick}>
        Save
      </LoadingButton>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onClick).toHaveBeenCalledOnce();
    rerender(
      <LoadingButton loading loadingText="Saving..." onClick={onClick}>
        Save
      </LoadingButton>,
    );
    expect(screen.getByRole("button")).toBeDisabled();
    expect(screen.getByRole("button")).toHaveTextContent("Saving...");
  });

  test("ErrorNote and MockNote render only when needed", () => {
    const { container, rerender } = render(<ErrorNote error="" />);
    expect(container).toBeEmptyDOMElement();
    rerender(<ErrorNote error="Something failed" />);
    expect(screen.getByText("Something failed")).toBeInTheDocument();
    rerender(<MockNote show />);
    expect(screen.getByText(/sample results/)).toBeInTheDocument();
    expect(screen.getByText(/never count towards your scores/)).toBeInTheDocument();
  });

  test("Select maps [value, label] options and reports the value", async () => {
    const onChange = vi.fn();
    render(
      <Select
        label="Level"
        value="b"
        onChange={onChange}
        options={[
          ["b", "Beginner"],
          ["a", "Advanced"],
        ]}
      />,
    );
    await userEvent.selectOptions(screen.getByLabelText("Level"), "Advanced");
    expect(onChange).toHaveBeenCalledWith("a");
  });

  test("PageHeader sets the document title and restores it", () => {
    const { unmount } = render(<PageHeader title="Skill Gap" />);
    expect(document.title).toBe("Skill Gap · Pathfinder");
    unmount();
    expect(document.title).toBe("Pathfinder · AI Employability OS");
  });

  test("ProgressBar clamps to 0-100%", () => {
    const { container, rerender } = render(<ProgressBar value={140} />);
    expect(container.querySelector("[style]")).toHaveStyle({ width: "100%" });
    rerender(<ProgressBar value={-5} />);
    expect(container.querySelector("[style]")).toHaveStyle({ width: "0%" });
  });
});

function ModalDemo({ onClose = () => {} }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      {open && (
        <Modal
          label="Edit profile"
          onClose={() => {
            onClose();
            setOpen(false);
          }}
        >
          <input aria-label="Name" />
          <button>Save</button>
        </Modal>
      )}
    </>
  );
}

describe("Modal", () => {
  test("is a labelled dialog that focuses its first field", async () => {
    render(<ModalDemo />);
    await userEvent.click(screen.getByText("Open"));
    expect(screen.getByRole("dialog", { name: "Edit profile" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveFocus();
  });

  test("Escape closes it and returns focus to the opener", async () => {
    const onClose = vi.fn();
    render(<ModalDemo onClose={onClose} />);
    const opener = screen.getByText("Open");
    await userEvent.click(opener);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  test("Tab wraps around inside the dialog", async () => {
    render(<ModalDemo />);
    await userEvent.click(screen.getByText("Open"));
    await userEvent.tab(); // Name -> Save
    expect(screen.getByText("Save")).toHaveFocus();
    await userEvent.tab(); // Save -> wraps to Name
    expect(screen.getByLabelText("Name")).toHaveFocus();
  });

  test("clicking the backdrop closes it", async () => {
    render(<ModalDemo />);
    await userEvent.click(screen.getByText("Open"));
    await userEvent.click(screen.getByLabelText("Close dialog"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("ErrorBoundary", () => {
  function Boom({ fail }) {
    if (fail) throw new Error("kaboom");
    return <p>All good</p>;
  }

  test("shows a recovery screen and clears it when the route changes", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { rerender } = render(
      <ErrorBoundary resetKey="/a">
        <Boom fail />
      </ErrorBoundary>,
    );
    expect(screen.getByText("Something went wrong on this page")).toBeInTheDocument();
    rerender(
      <ErrorBoundary resetKey="/b">
        <Boom fail={false} />
      </ErrorBoundary>,
    );
    expect(screen.getByText("All good")).toBeInTheDocument();
    vi.restoreAllMocks();
  });
});
