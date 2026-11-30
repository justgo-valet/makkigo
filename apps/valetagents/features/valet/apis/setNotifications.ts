import { apiClient } from "@/libs/common/api/apiClient";

const setNotifications = async (enabled: boolean): Promise<void> => {
  await apiClient.put("staff/me/notification-setting", { json: { enabled } });
};

export { setNotifications };
