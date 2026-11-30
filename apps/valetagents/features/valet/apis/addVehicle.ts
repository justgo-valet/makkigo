import { apiClient } from "@/libs/common/api/apiClient";

interface AddVehicleInput {
  plateNumber: string;
  merchantId?: number;
}

const addVehicle = async (input: AddVehicleInput): Promise<void> => {
  await apiClient.post("valet-sessions", { json: input });
};

export { addVehicle };
export type { AddVehicleInput };
