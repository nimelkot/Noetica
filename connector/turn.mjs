import { z } from "zod";
const label = z.string().trim().min(1).max(160);
export const turnSchema = z.object({
  agent: z.string().min(1).max(100),
  role: z.enum(["user", "assistant", "tool"]),
  text: z.string().min(1).max(20000),
  entities: z.array(z.string().min(1).max(120)).max(16).optional(),
  decision: z.string().max(1200).optional(),
  next: z.string().max(1200).optional(),
  relations: z
    .array(
      z.object({
        subject: label,
        predicate: label,
        object: label,
        source: label,
        locator: z.string().trim().min(1).max(500),
      }),
    )
    .max(16)
    .optional(),
});
