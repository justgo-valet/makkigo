"use client";

import { track } from "@makkigo/analytics";
import { Button } from "@makkigo/ui";
import { CameraIcon, MicIcon, PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { formatPlateNumber } from "../formatters";
import { useAddVehicle } from "../hooks/useAddVehicle";
import { usePlateInput } from "../hooks/usePlateInput";

import AddVehicleSheet from "./AddVehicleSheet";
import SpeechInputDialog from "./SpeechInputDialog";

interface AddVehicleActionsProps {
  staffId: number;
  merchants: { id: number; name: string }[];
}

export default function AddVehicleActions({ staffId, merchants }: Readonly<AddVehicleActionsProps>) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const microphoneRef = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const [plateMethod, setPlateMethod] = useState<"typed" | "camera" | "voice">("typed");
  const plateInput = usePlateInput((found, method) => {
    setValue(formatPlateNumber(found));
    setPlateMethod(method);
  });
  const adding = useAddVehicle({
    staffId,
    onAdded: ({ merchantId = merchants[0]?.id }) => {
      track("Vehicle Added", { plate_input: plateMethod });
      plateInput.stopListening();
      setOpen(false);
      if (merchantId !== undefined) router.push(`/merchant-qr?merchant=${merchantId}`);
    },
  });

  const openForm = () => {
    adding.resetError();
    plateInput.clearMessage();
    setValue("");
    setPlateMethod("typed");
    setOpen(true);
  };

  const closeForm = () => {
    if (adding.isAdding) return;
    plateInput.stopListening();
    plateInput.clearMessage();
    setOpen(false);
  };

  return (
    <>
      <div className="mt-auto grid grid-cols-2 gap-2 pt-6">
        {plateInput.isSupported && (
          <div className="grid min-w-0 grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="xl"
              className="h-15 min-w-0 rounded-[18px]"
              aria-label="카메라로 차량 번호 읽기"
              disabled={adding.isAdding || plateInput.isScanning || plateInput.isListening}
              onClick={() => {
                openForm();
                void plateInput.scan();
              }}
            >
              <CameraIcon aria-hidden="true" className="size-6" />
            </Button>
            <Button
              ref={microphoneRef}
              type="button"
              variant={plateInput.isListening ? "default" : "outline"}
              size="xl"
              className="h-15 min-w-0 rounded-[18px]"
              aria-label={plateInput.isListening ? "그만 듣기" : "말로 차량 번호 입력"}
              aria-pressed={plateInput.isListening}
              disabled={adding.isAdding || plateInput.isScanning}
              onClick={() => {
                openForm();
                plateInput.toggleListening();
              }}
            >
              <MicIcon aria-hidden="true" className="size-6" />
            </Button>
          </div>
        )}
        <Button
          type="button"
          size="xl"
          className={`h-15 min-w-0 gap-1 rounded-[18px] px-2 text-base font-bold has-[>svg]:px-2 ${plateInput.isSupported ? "" : "col-span-2"}`}
          disabled={adding.isAdding || plateInput.isScanning}
          onClick={openForm}
        >
          <PlusIcon aria-hidden="true" className="size-5 shrink-0" />
          차량 추가하기
        </Button>
      </div>
      <AddVehicleSheet
        value={value}
        onValueChange={setValue}
        plateInput={plateInput}
        merchants={merchants}
        open={open && !plateInput.isListening}
        isAdding={adding.isAdding}
        errorMessage={adding.errorMessage}
        onAdd={adding.add}
        onClose={closeForm}
      />
      {open && plateInput.isListening && (
        <SpeechInputDialog
          isReady={plateInput.isSpeechReady}
          heardText={plateInput.heardText}
          onFinish={plateInput.toggleListening}
          onClose={closeForm}
          onRestoreFocus={() => microphoneRef.current?.focus()}
        />
      )}
    </>
  );
}
