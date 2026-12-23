import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import Home from "./page";

vi.mock("@/features/navigation/public-navbar", () => ({
  default: () => <header>Public Navbar</header>,
}));

vi.mock("@/features/home/featured-donation-requests", () => ({
  default: () => <section id="featured-requests">Featured Requests</section>,
}));

vi.mock("@/features/home/home-contact-section", () => ({
  default: () => <section id="contact">Contact Section</section>,
}));

describe("Public Homepage", () => {
  it("renders Hero CTAs, featured requests, contact section, and footer links", () => {
    render(<Home />);

    const joinLinks = screen.getAllByRole("link", { name: "Join as Donor" });
    expect(joinLinks[0]?.getAttribute("href")).toBe("/register");

    const searchLinks = screen.getAllByRole("link", { name: "Search Donors" });
    expect(searchLinks[0]?.getAttribute("href")).toBe("/search-donors");

    expect(screen.getByText("Featured Requests")).toBeTruthy();
    expect(screen.getByText("Contact Section")).toBeTruthy();
    expect(
      screen.getByRole("navigation", { name: "Footer explore navigation" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("navigation", { name: "Footer guide navigation" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("navigation", { name: "Footer account navigation" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Open donation assistant" }),
    ).toBeNull();
  });
});
