"use client";

import { useTheme } from "next-themes";
import { Toaster } from "sonner";

import useMounted from "@/hooks/use-mounted";

export default function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  const mounted = useMounted();

  const theme = mounted && resolvedTheme === "dark" ? "dark" : "light";

  return <Toaster position="top-right" richColors theme={theme} />;
}
