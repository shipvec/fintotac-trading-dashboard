import { z } from 'zod';
export const contactSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(100),
  email: z.email('Enter a valid email address.').max(255),
  message: z.string().trim().min(1, 'Write a message.').max(4000),
  // Hidden field a person leaves empty.
  trap: z.string().max(200),
});
export type ContactInput = z.infer<typeof contactSchema>;
