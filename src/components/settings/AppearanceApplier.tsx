"use client";

import { useEffect } from "react";
import { MotionConfig } from "framer-motion";
import type { AppearancePreferences } from "@/lib/supabase/settingsActions";

export function applyAppearanceToDocument(
  prefs: Pick<AppearancePreferences, "density" | "font_size" | "reduce_motion"> | null,
) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.density = prefs?.density ?? "comfortable";
  root.dataset.fontSize = prefs?.font_size ?? "medium";
  root.dataset.reduceMotion = prefs?.reduce_motion ? "true" : "false";
}

export function AppearanceApplier({
  preferences,
  children,
}: {
  preferences: AppearancePreferences | null;
  children: React.ReactNode;
}) {
  useEffect(() => {
    applyAppearanceToDocument(preferences);
  }, [preferences]);

  return (
    <MotionConfig reducedMotion={preferences?.reduce_motion ? "always" : "user"}>
      {children}
    </MotionConfig>
  );
}
