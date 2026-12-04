"use client";

import { cn } from "@makkigo/ui";
import { useState } from "react";

import AppHeader from "@/components/layouts/AppHeader";
import NotificationSheet from "@/features/notification/NotificationSheet";

import { useCompletePickup } from "../hooks/useCompletePickup";
import { useNotificationToggle } from "../hooks/useNotificationToggle";
import { useParkValetSession } from "../hooks/useParkValetSession";
import { useValetSessions } from "../hooks/useValetSessions";

import AddVehicleActions from "./AddVehicleActions";
import EarlyPickupDialog from "./EarlyPickupDialog";
import PlateConfirmSheet from "./PlateConfirmSheet";
import VehicleBoard from "./VehicleBoard";

import type { MenuAccess } from "@/libs/auth/menuItems";
import type { ValetSession, ValetSessionListResponse } from "../schemas/sessions";

interface VehicleManagementProps {
  staffId: number;
  initialData: ValetSessionListResponse;
  initialDataUpdatedAt: number;
  hasWorkTime: boolean;
  merchants: { id: number; name: string }[];
  menu: MenuAccess;
}

export default function VehicleManagement({
  staffId,
  initialData,
  initialDataUpdatedAt,
  hasWorkTime,
  merchants,
  menu,
}: Readonly<VehicleManagementProps>) {
  const { sessions, completedCount, notificationsEnabled, updatedAt, errorMessage } = useValetSessions({
    staffId,
    initialData,
    initialDataUpdatedAt,
  });
  const pickupRequest = sessions.find(({ status }) => status === "PICKUP_REQUESTED");
  const [parkTarget, setParkTarget] = useState<ValetSession | null>(null);
  const parking = useParkValetSession({ staffId, onParked: () => setParkTarget(null) });

  const notifications = useNotificationToggle({ staffId });
  const [completeTarget, setCompleteTarget] = useState<ValetSession | null>(null);
  const completing = useCompletePickup({
    staffId,
    onCompleted: () => setCompleteTarget(null),
  });
  const isEarlyPickup = completeTarget?.status === "PARKED";
  const closeComplete = () => !completing.isCompleting && setCompleteTarget(null);

  const selectSession = (session: ValetSession) => {
    if (session.status === "ARRIVING") {
      parking.resetError();
      setParkTarget(session);
    } else {
      completing.resetError();
      setCompleteTarget(session);
    }
  };

  return (
    <div
      className={cn(
        "mx-auto flex min-h-full w-full max-w-md flex-col",
        pickupRequest && "animate-pickup-blink",
      )}
    >
      <AppHeader
        menu={menu}
        home
        notificationsEnabled={notificationsEnabled}
        onBellClick={notifications.openSheet}
        qrHref="/merchant-qr"
      />

      <VehicleBoard
        sessions={sessions}
        completedCount={completedCount}
        updatedAt={updatedAt}
        errorMessage={errorMessage}
        onSelectSession={selectSession}
      />

      <AddVehicleActions staffId={staffId} merchants={merchants} />

      <PlateConfirmSheet
        title="주차 완료"
        description="확인을 누르면 이 차량을 주차 완료로 처리해요."
        plateNumber={parkTarget?.plateNumber ?? null}
        isPending={parking.isParking}
        errorMessage={parking.errorMessage}
        onConfirm={() => parkTarget && parking.park(parkTarget.id)}
        onClose={() => !parking.isParking && setParkTarget(null)}
      />
      <PlateConfirmSheet
        title="출차 완료"
        description="확인을 누르면 이 차량을 출차 완료로 처리해요."
        plateNumber={completeTarget && !isEarlyPickup ? completeTarget.plateNumber : null}
        fee={completeTarget?.fee ?? null}
        isPending={completing.isCompleting}
        errorMessage={completing.errorMessage}
        onConfirm={() => completeTarget && completing.complete(completeTarget.id)}
        onClose={closeComplete}
      />
      <EarlyPickupDialog
        plateNumber={completeTarget && isEarlyPickup ? completeTarget.plateNumber : null}
        isPending={completing.isCompleting}
        errorMessage={completing.errorMessage}
        onConfirm={() => completeTarget && completing.complete(completeTarget.id)}
        onClose={closeComplete}
      />
      <NotificationSheet
        staffId={staffId}
        open={notifications.open}
        enabled={notificationsEnabled}
        hasWorkTime={hasWorkTime}
        isToggling={notifications.isPending}
        toggleErrorMessage={notifications.errorMessage}
        onToggle={notifications.toggle}
        onClose={notifications.close}
      />
    </div>
  );
}
