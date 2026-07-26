import { tool } from "@openai/agents";
import { z } from "zod";
import { db } from "@/lib/db";
import { runbooks } from "@/lib/db/schema";
import { ilike, or, eq, sql } from "drizzle-orm";

export const searchRunbooks = tool({
  name: "search_runbooks",
  description:
    "Searches the runbook knowledge base using keywords. Use terms from the alert title, error type, or affected service.",
  parameters: z.object({
    query: z.string().describe("Space-separated keywords to search for"),
  }),
  execute: async ({ query }) => {
    const terms = query
      .split(" ")
      .map((t) => t.trim())
      .filter(Boolean);

    if (terms.length === 0) return "No search terms provided.";

    const conditions = terms.flatMap((t) => [
      ilike(runbooks.title, `%${t}%`),
      ilike(runbooks.content, `%${t}%`),
    ]);

    const results = await db
      .select({
        id: runbooks.id,
        title: runbooks.title,
        tags: runbooks.tags,
        preview: sql<string>`left(${runbooks.content}, 400)`,
      })
      .from(runbooks)
      .where(or(...conditions))
      .limit(5);

    if (results.length === 0) {
      return "No matching runbooks found. The knowledge base may be empty — runbooks can be added via the dashboard.";
    }
    return JSON.stringify(results);
  },
});

export const getRunbook = tool({
  name: "get_runbook",
  description: "Fetches the full content of a runbook by its ID.",
  parameters: z.object({
    id: z.string().uuid().describe("The runbook ID from search results"),
  }),
  execute: async ({ id }) => {
    const [runbook] = await db.select().from(runbooks).where(eq(runbooks.id, id)).limit(1);
    if (!runbook) return "Runbook not found.";
    return JSON.stringify(runbook);
  },
});

export const listAllRunbooks = tool({
  name: "list_all_runbooks",
  description: "Lists all available runbooks by title. Use this if search returns no results to see what's available.",
  parameters: z.object({}),
  execute: async () => {
    const all = await db.select({ id: runbooks.id, title: runbooks.title, tags: runbooks.tags }).from(runbooks).limit(20);
    if (all.length === 0) return "No runbooks in the knowledge base yet.";
    return JSON.stringify(all);
  },
});
