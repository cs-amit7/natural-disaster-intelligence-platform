import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import RiskLegend from "./RiskLegend.jsx";

describe("RiskLegend", () => {
  it("renders all four risk levels with text labels and icons", () => {
    render(<RiskLegend />);

    expect(screen.getByText("Low")).toBeInTheDocument();
    expect(screen.getByText("Medium")).toBeInTheDocument();
    expect(screen.getByText("High")).toBeInTheDocument();
    expect(screen.getByText("Stale")).toBeInTheDocument();

    expect(screen.getByText("✔")).toBeInTheDocument();
    expect(screen.getByText("⚠")).toBeInTheDocument();
    expect(screen.getByText("⛔")).toBeInTheDocument();
    expect(screen.getByText("?")).toBeInTheDocument();
  });
});
