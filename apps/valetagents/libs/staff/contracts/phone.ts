import { z } from "zod";

// 기사 휴대폰 번호(행운 스크래치 당첨 연락용). 고객 앱과 같은 형식: 010 으로 시작하는 11자리, 공백 · - 허용
const staffPhoneNumberSchema = z
  .string()
  .transform((value) => value.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^010\d{8}$/));

const updateStaffPhoneBodySchema = z.object({ phoneNumber: staffPhoneNumberSchema }).strict();

// 010-1234-5678
const formatStaffPhone = (value: string) => value.replace(/^(\d{3})(\d{3,4})(\d{4})$/, "$1-$2-$3");

export { formatStaffPhone, staffPhoneNumberSchema, updateStaffPhoneBodySchema };
export type UpdateStaffPhoneBody = z.input<typeof updateStaffPhoneBodySchema>;
