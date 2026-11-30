import { z } from "zod";

const STAFF_NAME_MAX_LENGTH = 20;

const staffNameSchema = z.string().trim().min(1).max(STAFF_NAME_MAX_LENGTH);

const updateStaffNameBodySchema = z.object({ name: staffNameSchema }).strict();

export { STAFF_NAME_MAX_LENGTH, staffNameSchema, updateStaffNameBodySchema };
export type UpdateStaffNameBody = z.infer<typeof updateStaffNameBodySchema>;
