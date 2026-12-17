"use client";

import { useEffect } from "react";

import { initAnalytics } from "./mixpanel";

import type { AnalyticsApp } from "./mixpanel";

export default function Analytics({ app }: Readonly<{ app: AnalyticsApp }>) {
  useEffect(() => {
    initAnalytics(app);
  }, [app]);

  return null;
}
