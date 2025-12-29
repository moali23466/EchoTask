import { z } from 'zod';
import { insertTranscriptSchema, insertTaskSchema, transcripts, tasks, followUpEmails } from './schema';

// ============================================
// SHARED ERROR SCHEMAS
// ============================================
export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  unauthorized: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

// ============================================
// API CONTRACT
// ============================================
export const api = {
  transcripts: {
    list: {
      method: 'GET' as const,
      path: '/api/transcripts',
      responses: {
        200: z.array(z.custom<typeof transcripts.$inferSelect & { tasks: (typeof tasks.$inferSelect)[]; emails: (typeof followUpEmails.$inferSelect)[] }>()),
        401: errorSchemas.unauthorized,
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/transcripts/:id',
      responses: {
        200: z.custom<typeof transcripts.$inferSelect & { tasks: (typeof tasks.$inferSelect)[]; emails: (typeof followUpEmails.$inferSelect)[] }>(),
        404: errorSchemas.notFound,
        401: errorSchemas.unauthorized,
      },
    },
    process: {
      method: 'POST' as const,
      path: '/api/transcripts/process',
      input: z.object({
        content: z.string().min(10, "Transcript must be at least 10 characters"),
      }),
      responses: {
        201: z.object({
          transcript: z.custom<typeof transcripts.$inferSelect>(),
          tasks: z.array(z.custom<typeof tasks.$inferSelect>()),
          email: z.custom<typeof followUpEmails.$inferSelect>(),
        }),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/transcripts/:id',
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
        401: errorSchemas.unauthorized,
      },
    },
  },
  tasks: {
    list: {
      method: 'GET' as const,
      path: '/api/tasks',
      responses: {
        200: z.array(z.custom<typeof tasks.$inferSelect>()),
        401: errorSchemas.unauthorized,
      },
    },
    toggle: {
      method: 'PATCH' as const,
      path: '/api/tasks/:id/toggle',
      input: z.object({
        completed: z.boolean(),
      }),
      responses: {
        200: z.custom<typeof tasks.$inferSelect>(),
        404: errorSchemas.notFound,
        401: errorSchemas.unauthorized,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/tasks/:id',
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
        401: errorSchemas.unauthorized,
      },
    },
  },
  emails: {
    get: {
      method: 'GET' as const,
      path: '/api/emails/:id',
      responses: {
        200: z.custom<typeof followUpEmails.$inferSelect>(),
        404: errorSchemas.notFound,
        401: errorSchemas.unauthorized,
      },
    },
    markSent: {
      method: 'PATCH' as const,
      path: '/api/emails/:id/sent',
      responses: {
        200: z.custom<typeof followUpEmails.$inferSelect>(),
        404: errorSchemas.notFound,
        401: errorSchemas.unauthorized,
      },
    },
  },
  subscription: {
    status: {
      method: 'GET' as const,
      path: '/api/subscription/status',
      responses: {
        200: z.object({
          isSubscribed: z.boolean(),
          subscription: z.any().nullable(),
        }),
        401: errorSchemas.unauthorized,
      },
    },
    checkout: {
      method: 'POST' as const,
      path: '/api/subscription/checkout',
      responses: {
        200: z.object({
          url: z.string(),
        }),
        401: errorSchemas.unauthorized,
      },
    },
    portal: {
      method: 'POST' as const,
      path: '/api/subscription/portal',
      responses: {
        200: z.object({
          url: z.string(),
        }),
        401: errorSchemas.unauthorized,
      },
    },
  },
};

// ============================================
// REQUIRED: buildUrl helper
// ============================================
export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}

// ============================================
// TYPE HELPERS
// ============================================
export type ProcessTranscriptInput = z.infer<typeof api.transcripts.process.input>;
export type ToggleTaskInput = z.infer<typeof api.tasks.toggle.input>;
export type ValidationError = z.infer<typeof errorSchemas.validation>;
export type NotFoundError = z.infer<typeof errorSchemas.notFound>;
