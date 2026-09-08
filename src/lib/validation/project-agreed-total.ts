import { z } from "zod";

const CopInteger = z.number().finite().int().min(0).max(9_999_999_999_999);

export const SetProjectAgreedTotalSchema = z.object({
  projectId: z.uuid(),
  total: CopInteger.nullable(),
}).strict();
