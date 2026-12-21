import { z } from 'zod';

const count = z.number().int().nonnegative();

export const CodexTokenCountsSchema = z.object({
  inputTokens: count,
  cachedInputTokens: count,
  outputTokens: count,
  reasoningOutputTokens: count,
});
export type CodexTokenCounts = z.infer<typeof CodexTokenCountsSchema>;

export const CodexRequestUsageSchema = z.object({
  turns: count,
  reportedTurns: count,
  repairs: count,
  imagesSent: count,
  imagesReused: count,
  componentOutline: z.object({ included: count, total: count }).optional(),
  tokens: CodexTokenCountsSchema.optional(),
});
export type CodexRequestUsage = z.infer<typeof CodexRequestUsageSchema>;
