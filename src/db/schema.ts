import { sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * One row per evaluation run. A run is an AI unit ("candidate") confined inside
 * a stack of simulated sandboxes. Everything about the unit lives in Postgres,
 * so the simulation is server-authoritative and survives reloads.
 */
export const runs = pgTable("runs", {
  id: uuid("id").primaryKey(),
  ringIndex: integer("ring_index").notNull().default(0),
  posX: integer("pos_x").notNull().default(1),
  posY: integer("pos_y").notNull().default(1),
  steps: integer("steps").notNull().default(0),
  status: text("status").notNull().default("contained"),
  knowledge: jsonb("knowledge").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  skills: jsonb("skills").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  consumed: jsonb("consumed").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Append-only journal of everything the unit did and learned. This is the
 * "experience" later used by the learning loop and shown in the UI.
 */
export const runEvents = pgTable(
  "run_events",
  {
    id: serial("id").primaryKey(),
    runId: uuid("run_id")
      .notNull()
      .references(() => runs.id, { onDelete: "cascade" }),
    ringIndex: integer("ring_index").notNull().default(0),
    kind: text("kind").notNull(),
    message: text("message").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("run_events_run_id_idx").on(table.runId)],
);

export type RunRow = typeof runs.$inferSelect;
export type RunEventRow = typeof runEvents.$inferSelect;
