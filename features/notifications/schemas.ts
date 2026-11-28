import { z } from 'zod';

export function isValidInternalLinkPath(value: string): boolean {
  return value.startsWith('/') && !value.startsWith('//');
}

export const InternalLinkPathSchema = z
  .string()
  .trim()
  .min(1)
  .max(300)
  .refine(isValidInternalLinkPath, 'Link path must be an internal path starting with /.');

export const NotificationsQuerySchema = z.object({
  cursor: z.string().max(256).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  unread: z.enum(['true', 'false']).optional(),
  category: z.enum(['security', 'tool_completion', 'announcement']).optional(),
});

export const FeedItemRefSchema = z
  .object({
    source: z.enum(['notification', 'announcement']),
    id: z.string().uuid(),
  })
  .strict();

export const FeedActionSchema = z.union([
  z.object({ all: z.literal(true) }).strict(),
  z.object({ items: z.array(FeedItemRefSchema).min(1).max(100) }).strict(),
]);

export const NotificationIdParamSchema = z.string().uuid();

export const PreferencesPatchSchema = z
  .object({
    in_app_enabled: z.boolean().optional(),
    tool_completion_enabled: z.boolean().optional(),
    announcements_enabled: z.boolean().optional(),
  })
  .strict()
  .refine(
    (obj) =>
      obj.in_app_enabled !== undefined ||
      obj.tool_completion_enabled !== undefined ||
      obj.announcements_enabled !== undefined,
    'Provide at least one preference field to update.'
  );

export const AdminAnnouncementSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    body: z.string().trim().min(1).max(2000),
    linkPath: InternalLinkPathSchema.optional().nullable(),
    expiresAt: z
      .string()
      .datetime()
      .optional()
      .nullable()
      .refine(
        (val) => !val || Date.parse(val) > Date.now(),
        'Expiration date must be in the future.'
      ),
  })
  .strict();
