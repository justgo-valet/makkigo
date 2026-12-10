import { apiClient } from "@/libs/common/api/apiClient";

const recordLocationConsent = async () => {
  await apiClient.post("staff/me/consents/location");
};

export { recordLocationConsent };
