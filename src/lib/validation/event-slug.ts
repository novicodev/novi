import { z } from "zod";
import { validateSlug } from "@/lib/slug";

export const EventSlugSchema = z.string().trim().refine(
  (value) => validateSlug(value).valid,
  "Usa entre 3 y 60 letras minúsculas, números o guiones, sin nombres reservados.",
);
