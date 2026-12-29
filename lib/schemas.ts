import { z } from "zod";
const email = z.string().trim().email("Enter a valid email address.");
const name = z.string().trim().min(2, "Enter at least two characters.").max(60);
export const credentials = z.object({
  email,
  password: z.string().min(6, "Use at least six characters."),
  remember: z.boolean().optional(),
  name: name.optional(),
});
export const profile = z.object({
  name,
  email,
  detail: z.string().trim().min(2, "Please enter your teaching subject."),
  bio: z.string().max(350),
});
