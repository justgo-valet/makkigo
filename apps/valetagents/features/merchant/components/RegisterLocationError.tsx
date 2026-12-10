import { Button, FieldError } from "@makkigo/ui";

import type { RegisterLocationState } from "../hooks/useRegisterLocation";

export default function RegisterLocationError({ location }: Readonly<{ location: RegisterLocationState }>) {
  if (!location.errorMessage) return null;

  return (
    <div className="mb-3 flex flex-col items-center gap-1">
      <FieldError className="text-center">{location.errorMessage}</FieldError>
      {location.canOpenSettings && (
        <Button type="button" variant="link" className="h-auto px-0 text-sm" onClick={location.openSettings}>
          설정 열기
        </Button>
      )}
    </div>
  );
}
