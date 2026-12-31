/**
 * Zod schemas for the auth endpoints.
 *
 * These double as the API's input contract: the password policy, the field
 * lengths and the coercion rules all live here, and the generated 422 details
 * tell the client exactly which field failed and why.
 */
import { z } from 'zod';

export const emailField = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .max(255, 'Email is too long')
  .email('Enter a valid email address')
  .toLowerCase();

/**
 * Password policy: length does more for entropy than character-class rules,
 * so the floor is 8 with a required mix only of letters and digits, and a
 * generous ceiling (bcrypt silently truncates at 72 bytes, so reject above
 * that rather than accepting a password whose tail is ignored).
 */
export const passwordField = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be 72 characters or fewer')
  .refine((value) => /[a-zA-Z]/.test(value), 'Password must contain at least one letter')
  .refine((value) => /[0-9]/.test(value), 'Password must contain at least one number');

export const phoneField = z
  .string()
  .trim()
  .min(7, 'Enter a valid phone number')
  .max(20, 'Phone number is too long')
  .regex(/^[+0-9()\-\s]+$/, 'Phone number contains invalid characters');

export const registerSchema = z.object({
  email: emailField,
  password: passwordField,
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  lastName: z.string().trim().max(80).default(''),
  phone: phoneField.optional(),
});

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Password is required').max(72),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordField,
});

export const updateProfileSchema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().max(80).optional(),
  phone: phoneField.nullish(),
  avatarUrl: z.string().trim().max(500).optional(),
});

export const addressSchema = z.object({
  label: z.string().trim().max(60).default('Home'),
  type: z.enum(['shipping', 'billing']).default('shipping'),
  recipientName: z.string().trim().min(1, 'Recipient name is required').max(120),
  phone: phoneField,
  line1: z.string().trim().min(1, 'Address line 1 is required').max(200),
  line2: z.string().trim().max(200).nullish(),
  city: z.string().trim().min(1, 'City is required').max(100),
  state: z.string().trim().max(100).nullish(),
  postalCode: z.string().trim().max(20).nullish(),
  country: z.string().trim().max(100).default('Nepal'),
  isDefault: z.coerce.boolean().default(false),
});

export default { registerSchema, loginSchema, changePasswordSchema, updateProfileSchema, addressSchema };
