import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ActionBadge, CredibilityBadge } from "../components/ui/Badges";
import { KpiCard } from "../components/ui/KpiCard";
import { EmptyState, ErrorState } from "../components/ui/States";
import { formatCurrency, formatFrequency, formatNumber, formatPct, lossRatioTone } from "../utils/format";

describe("formatting utilities", () => {
  it("formats GBP currency compactly and accurately", () => {
    expect(formatCurrency(105400000, true)).toBe("£105.40M");
    expect(formatCurrency(74200, true)).toBe("£74.2K");
    expect(formatCurrency(970.22)).toBe("£970.22");
  });

  it("formats percentages, frequencies, and numbers", () => {
    expect(formatPct(74.661, 2)).toBe("74.66%");
    expect(formatPct(null)).toBe("—");
    expect(formatFrequency(0.3124)).toBe("0.312");
    expect(formatNumber(354140)).toBe("354,140");
  });

  it("returns appropriate loss ratio color classes", () => {
    expect(lossRatioTone(104.2)).toContain("rose");
    expect(lossRatioTone(73.1)).toContain("amber");
    expect(lossRatioTone(63.4)).toContain("emerald");
  });
});

describe("UI components", () => {
  it("renders management action and credibility badges", () => {
    render(
      <div>
        <ActionBadge action="Review" />
        <CredibilityBadge tier="Low Credibility" score={0.21} />
      </div>
    );
    expect(screen.getByText("Review")).toBeInTheDocument();
    expect(screen.getByText("Low Credibility")).toBeInTheDocument();
    expect(screen.getByText("(0.21)")).toBeInTheDocument();
  });

  it("renders KPI card, empty state, and error alert", () => {
    render(
      <div>
        <KpiCard label="Overall Loss Ratio" value="70.29%" delta="+4.1 pts" deltaTone="negative" />
        <EmptyState title="No matches" description="Adjust filters" />
        <ErrorState message="Backend offline" />
      </div>
    );
    expect(screen.getByText("Overall Loss Ratio")).toBeInTheDocument();
    expect(screen.getByText("70.29%")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Backend offline");
  });
});
