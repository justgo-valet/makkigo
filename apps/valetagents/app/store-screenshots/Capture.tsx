"use client";

import QueryProvider from "@/components/providers/QueryProvider";
import MyMerchants from "@/features/merchant/components/MyMerchants";
import CompletedHistory from "@/features/valet/components/CompletedHistory";
import VehicleManagement from "@/features/valet/components/VehicleManagement";
import { parseValetSessionListResponse } from "@/features/valet/schemas/sessions";

import fixtures from "../../../../tools/app-store/valetagents-fixtures.json";

import type { ValetSessionListResponse } from "@/features/valet/schemas/sessions";
import type { MenuAccess } from "@/libs/auth/menuItems";
import type { MyMerchant } from "@/libs/merchant/contracts/merchants";
import type { CompletedHistory as CompletedHistoryData } from "@/libs/valet/contracts/completed-history";

type CaptureScene = "board" | "register" | "pickup" | "history" | "merchants";
type VehicleScene = Extract<CaptureScene, "board" | "register" | "pickup">;

interface CaptureProps {
  scene: CaptureScene;
}

const STAFF_ID = 7001;
const CAPTURE_TIME = Date.parse("2026-11-21T05:30:00.000Z");
const MENU: MenuAccess = { staffId: STAFF_ID, role: "VALET_AGENT" };

const VALET_SESSIONS_PATH = "/api/v1/valet-sessions";
const MY_MERCHANTS_PATH = "/api/v1/staff/me/merchants";
const HISTORY_PATH = "/__capture/history";

const VEHICLE_SCENES: Record<VehicleScene, ValetSessionListResponse> = {
  board: parseValetSessionListResponse(fixtures.scenes.board[VALET_SESSIONS_PATH]),
  register: parseValetSessionListResponse(fixtures.scenes.register[VALET_SESSIONS_PATH]),
  pickup: parseValetSessionListResponse(fixtures.scenes.pickup[VALET_SESSIONS_PATH]),
};

const MY_MERCHANTS: MyMerchant[] = fixtures.scenes.merchants[MY_MERCHANTS_PATH].items;
const VEHICLE_MERCHANTS = MY_MERCHANTS.map(({ id, name }) => ({ id, name }));
const HISTORY = fixtures.scenes.history[HISTORY_PATH] as CompletedHistoryData;

function VehicleScene({ scene }: Readonly<{ scene: VehicleScene }>) {
  return (
    <VehicleManagement
      staffId={STAFF_ID}
      initialData={VEHICLE_SCENES[scene]}
      initialDataUpdatedAt={CAPTURE_TIME}
      hasWorkTime
      merchants={VEHICLE_MERCHANTS}
      menu={MENU}
    />
  );
}

function Scene({ scene }: Readonly<CaptureProps>) {
  switch (scene) {
    case "board":
    case "register":
    case "pickup":
      return <VehicleScene scene={scene} />;
    case "history":
      return <CompletedHistory menu={MENU} history={HISTORY} />;
    case "merchants":
      return <MyMerchants staffId={STAFF_ID} menu={MENU} merchants={MY_MERCHANTS} locationConsented />;
  }
}

export default function Capture({ scene }: Readonly<CaptureProps>) {
  return (
    <div data-capture-scene={scene} className="contents">
      <QueryProvider sessionKey={`app-store-capture-${scene}`}>
        <Scene scene={scene} />
      </QueryProvider>
    </div>
  );
}

export type { CaptureScene };
