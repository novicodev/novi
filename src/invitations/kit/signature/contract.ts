import { z } from "zod";

/** What a saved or published document says when it is signed. */
export const NoviSignatureSchema = z.object({
  payload: z.object({ version: z.literal(1) }).strict(),
  fallback: z.literal("omit"),
}).strict();
