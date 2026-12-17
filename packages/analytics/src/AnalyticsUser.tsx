"use client";

import { useEffect } from "react";

import { identifyUser } from "./mixpanel";

export default function AnalyticsUser({ id }: Readonly<{ id: string }>) {
  useEffect(() => {
    identifyUser(id);
  }, [id]);

  return null;
}
