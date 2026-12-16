import { z } from "zod";

export const credentialsSchema = z.object({
  matricule: z.string().trim().min(4).max(32).transform((v) => v.toUpperCase()),
  birthDate: z.iso.date(),
  code: z.string().trim().min(8).max(20),
});
