import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import DonationRequestPageShell from "@/features/donation-requests/donation-request-page-shell";
import ThemeProvider from "@/providers/theme-provider";
import SettingsPage from "./settings-page";

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    onClick,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a
      href={href}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        event.preventDefault();
      }}
    >
      {children}
    </a>
  ),
}));

vi.mock("sonner", () => ({
  Toaster: ({ theme }: { theme?: string }) => (
    <div data-testid="themed-toaster" data-theme={theme} />
  ),
}));

type MatchMediaController = {
  setDark: (next: boolean) => void;
};

const installMatchMedia = (initialDark: boolean): MatchMediaController => {
  let isDark = initialDark;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const mediaQueryList = {
    get matches() {
      return isDark;
    },
    media: "(prefers-color-scheme: dark)",
    onchange: null,
    addListener: (listener: (event: MediaQueryListEvent) => void) => {
      listeners.add(listener);
    },
    removeListener: (listener: (event: MediaQueryListEvent) => void) => {
      listeners.delete(listener);
    },
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => true,
  } as unknown as MediaQueryList;

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn(() => mediaQueryList),
    writable: true,
  });

  return {
    setDark(next) {
      isDark = next;

      for (const listener of Array.from(listeners)) {
        listener({
          matches: next,
          media: "(prefers-color-scheme: dark)",
        } as MediaQueryListEvent);
      }
    },
  };
};

const renderSettings = () =>
  render(
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      disableTransitionOnChange
      enableColorScheme
      enableSystem
    >
      <SettingsPage />
    </ThemeProvider>,
  );

const isDarkDocument = () =>
  document.documentElement.classList.contains("dark");

const isChecked = (element: HTMLElement) =>
  (element as HTMLInputElement).checked;

describe("settings theme preferences", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = "";
    document.documentElement.removeAttribute("style");
  });

  it("applies light and ignores a dark system preference", async () => {
    const media = installMatchMedia(true);
    const user = userEvent.setup();

    renderSettings();

    const light = await screen.findByRole("radio", { name: /^Light/ });
    const system = screen.getByRole("radio", { name: /^System/ });

    await waitFor(() => expect(isChecked(system)).toBe(true));
    expect(isDarkDocument()).toBe(true);

    await user.click(light);

    await waitFor(() => expect(isChecked(light)).toBe(true));
    expect(localStorage.getItem("theme")).toBe("light");
    expect(isDarkDocument()).toBe(false);

    act(() => media.setDark(true));

    expect(isDarkDocument()).toBe(false);
  });

  it("applies dark and overrides a light system preference", async () => {
    const media = installMatchMedia(false);
    const user = userEvent.setup();

    renderSettings();

    const dark = await screen.findByRole("radio", { name: /^Dark/ });

    await waitFor(() =>
      expect(isChecked(screen.getByRole("radio", { name: /^System/ }))).toBe(
        true,
      ),
    );
    expect(isDarkDocument()).toBe(false);

    await user.click(dark);

    await waitFor(() => expect(isChecked(dark)).toBe(true));
    expect(localStorage.getItem("theme")).toBe("dark");
    expect(isDarkDocument()).toBe(true);

    act(() => media.setDark(false));
    act(() => media.setDark(true));

    expect(isDarkDocument()).toBe(true);
    expect(isChecked(dark)).toBe(true);
  });

  it("persists System and follows device appearance changes", async () => {
    const media = installMatchMedia(false);
    const user = userEvent.setup();

    renderSettings();

    const light = await screen.findByRole("radio", { name: /^Light/ });
    const system = screen.getByRole("radio", { name: /^System/ });

    await user.click(light);
    await user.click(system);

    await waitFor(() => expect(isChecked(system)).toBe(true));
    expect(localStorage.getItem("theme")).toBe("system");
    expect(isDarkDocument()).toBe(false);

    act(() => media.setDark(true));

    await waitFor(() => expect(isDarkDocument()).toBe(true));
    expect(isChecked(system)).toBe(true);
    expect(localStorage.getItem("theme")).toBe("system");

    act(() => media.setDark(false));

    await waitFor(() => expect(isDarkDocument()).toBe(false));
    expect(isChecked(system)).toBe(true);
    expect(localStorage.getItem("theme")).toBe("system");
  });

  it("restores the saved preference after a reload", async () => {
    installMatchMedia(false);
    const user = userEvent.setup();

    const firstRender = renderSettings();
    const dark = await screen.findByRole("radio", { name: /^Dark/ });

    await user.click(dark);
    await waitFor(() => expect(isChecked(dark)).toBe(true));
    expect(localStorage.getItem("theme")).toBe("dark");

    firstRender.unmount();
    document.documentElement.className = "";

    renderSettings();

    const reloadedDark = await screen.findByRole("radio", { name: /^Dark/ });

    await waitFor(() => expect(isChecked(reloadedDark)).toBe(true));
    await waitFor(() => expect(isDarkDocument()).toBe(true));
  });

  it("keeps the selected preference while dashboard routes change", async () => {
    installMatchMedia(false);
    const user = userEvent.setup();
    const view = (route: "settings" | "profile") =>
      route === "settings" ? <SettingsPage /> : <p>Profile dashboard route</p>;

    const { rerender } = render(
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        {view("settings")}
      </ThemeProvider>,
    );

    const dark = await screen.findByRole("radio", { name: /^Dark/ });

    await user.click(dark);
    await waitFor(() => expect(isChecked(dark)).toBe(true));

    rerender(
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        {view("profile")}
      </ThemeProvider>,
    );

    expect(screen.getByText("Profile dashboard route")).toBeTruthy();
    expect(isDarkDocument()).toBe(true);
    expect(localStorage.getItem("theme")).toBe("dark");

    rerender(
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        {view("settings")}
      </ThemeProvider>,
    );

    const darkAgain = await screen.findByRole("radio", { name: /^Dark/ });

    await waitFor(() => expect(isChecked(darkAgain)).toBe(true));
    expect(isDarkDocument()).toBe(true);
  });

  it("renders existing shared surfaces and themed toasts in both themes", async () => {
    installMatchMedia(false);
    const user = userEvent.setup();

    render(
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        disableTransitionOnChange
        enableColorScheme
        enableSystem
      >
        <DonationRequestPageShell
          description="Shared donation request page description."
          title="Profile"
        >
          <p>Existing dashboard content</p>
        </DonationRequestPageShell>
        <SettingsPage />
      </ThemeProvider>,
    );

    const dark = await screen.findByRole("radio", { name: /^Dark/ });

    await user.click(dark);

    await waitFor(() =>
      expect(
        screen.getByTestId("themed-toaster").getAttribute("data-theme"),
      ).toBe("dark"),
    );
    expect(screen.getByText("Existing dashboard content")).toBeTruthy();
    expect(
      screen
        .getAllByRole("main")
        .some((main) => main.className.includes("dark:bg-slate-950")),
    ).toBe(true);

    const light = screen.getByRole("radio", { name: /^Light/ });

    await user.click(light);

    await waitFor(() =>
      expect(
        screen.getByTestId("themed-toaster").getAttribute("data-theme"),
      ).toBe("light"),
    );
    expect(isDarkDocument()).toBe(false);
    expect(screen.getByText("Existing dashboard content")).toBeTruthy();
  });
});
