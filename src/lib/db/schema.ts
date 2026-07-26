import { pgTable, text, timestamp, integer, jsonb, uuid } from "drizzle-orm/pg-core";

export const incidents = pgTable("incidents", {
  id: uuid("id").primaryKey().defaultRandom(),
  alertSource: text("alert_source").notNull(), // pagerduty | grafana | datadog | custom
  alertId: text("alert_id").notNull(),         // dedup key from source
  title: text("title").notNull(),
  severity: text("severity").notNull().default("unknown"), // p1 | p2 | p3 | unknown
  status: text("status").notNull().default("firing"),      // firing | investigating | resolved
  rawPayload: jsonb("raw_payload"),
  aiFeedback: text("ai_feedback"), // "up" | "down" | null
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const incidentEvents = pgTable("incident_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  incidentId: uuid("incident_id").notNull().references(() => incidents.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // alert_received | slack_posted | resolved | agent_update
  payload: jsonb("payload"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const runbooks = pgTable("runbooks", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  tags: text("tags").array(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const postmortems = pgTable("postmortems", {
  id: uuid("id").primaryKey().defaultRandom(),
  incidentId: uuid("incident_id").notNull().references(() => incidents.id, { onDelete: "cascade" }),
  contentUrl: text("content_url"),      // Vercel Blob URL (Phase 3)
  contentMd: text("content_md"),        // inline markdown
  status: text("status").notNull().default("draft"), // draft | final
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Incident = typeof incidents.$inferSelect;
export type IncidentInsert = typeof incidents.$inferInsert;
export type IncidentEvent = typeof incidentEvents.$inferSelect;
