import { notFound } from "next/navigation";

import Capture from "./Capture";

import type { CaptureScene } from "./Capture";

const CAPTURE_SCENES = new Set<CaptureScene>([
  "board",
  "register",
  "pickup",
  "history",
  "merchants",
]);

interface ScreenshotPageProps {
  searchParams: Promise<{ scene?: string | string[] }>;
}

export default async function ScreenshotPage({ searchParams }: Readonly<ScreenshotPageProps>) {
  if (process.env.NODE_ENV !== "development" || process.env.APP_STORE_SCREENSHOTS !== "1") {
    notFound();
  }

  const requestedScene = (await searchParams).scene;
  const scene = typeof requestedScene === "string" ? requestedScene : "board";
  if (!CAPTURE_SCENES.has(scene as CaptureScene)) notFound();

  return <Capture scene={scene as CaptureScene} />;
}
