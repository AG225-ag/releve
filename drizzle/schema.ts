import { boolean, index, int, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing Google & Manus OAuth and multi-team workspaces.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  avatarUrl: text("avatarUrl"),
  activeTeamId: int("activeTeamId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const teams = mysqlTable("teams", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 80 }).notNull(),
  description: text("description"),
  inviteCode: varchar("inviteCode", { length: 12 }).notNull().unique(),
  inviteCodeExpiresAt: timestamp("inviteCodeExpiresAt"),
  inviteCodeRevoked: boolean("inviteCodeRevoked").default(false).notNull(),
  inviteCodeMaxUses: int("inviteCodeMaxUses"),
  inviteCodeUsesCount: int("inviteCodeUsesCount").default(0).notNull(),
  ownerId: int("ownerId").notNull().references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Team = typeof teams.$inferSelect;
export type InsertTeam = typeof teams.$inferInsert;

export const teamMembers = mysqlTable("team_members", {
  id: int("id").autoincrement().primaryKey(),
  teamId: int("teamId").notNull().references(() => teams.id, { onDelete: "cascade" }),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: mysqlEnum("role", ["owner", "admin", "member", "viewer"]).default("member").notNull(),
  joinedAt: timestamp("joinedAt").defaultNow().notNull(),
}, table => ({
  teamUserUnique: uniqueIndex("team_members_team_user_unique").on(table.teamId, table.userId),
}));

export type TeamMember = typeof teamMembers.$inferSelect;
export type InsertTeamMember = typeof teamMembers.$inferInsert;

export const handoffItems = mysqlTable("handoff_items", {
  id: int("id").autoincrement().primaryKey(),
  teamId: int("teamId").notNull().references(() => teams.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 160 }).notNull(),
  details: text("details"),
  category: varchar("category", { length: 50 }).default("Général"),
  priority: mysqlEnum("priority", ["low", "normal", "high", "urgent"]).default("normal").notNull(),
  status: mysqlEnum("status", ["pending", "acknowledged", "completed", "cancelled"]).default("pending").notNull(),
  dueDate: timestamp("dueDate"),
  assignedTo: int("assignedTo").references(() => users.id, { onDelete: "set null" }),
  createdBy: int("createdBy").notNull().references(() => users.id),
  // Certified Acknowledgment ("Accusé de lecture certifié / Émargement numérique")
  acknowledgedAt: timestamp("acknowledgedAt"),
  acknowledgedByUserId: int("acknowledgedByUserId").references(() => users.id, { onDelete: "set null" }),
  acknowledgmentSignature: text("acknowledgmentSignature"),
  // Attachments stored as JSON array [{ name, url, size, type }]
  attachments: text("attachments"),
  // Reason when cancelling or reopening
  statusReason: text("statusReason"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  completedAt: timestamp("completedAt"),
}, table => ({
  teamStatusIndex: index("handoff_items_team_status_idx").on(table.teamId, table.status),
  teamPriorityIndex: index("handoff_items_team_priority_idx").on(table.teamId, table.priority),
  teamCreatedIndex: index("handoff_items_team_created_idx").on(table.teamId, table.createdAt),
}));

export type HandoffItem = typeof handoffItems.$inferSelect;
export type InsertHandoffItem = typeof handoffItems.$inferInsert;

export const handoffItemEvents = mysqlTable("handoff_item_events", {
  id: int("id").autoincrement().primaryKey(),
  itemId: int("itemId").notNull().references(() => handoffItems.id, { onDelete: "cascade" }),
  teamId: int("teamId").notNull().references(() => teams.id, { onDelete: "cascade" }),
  userId: int("userId").notNull().references(() => users.id),
  userName: varchar("userName", { length: 120 }),
  eventType: varchar("eventType", { length: 50 }).notNull(),
  summary: varchar("summary", { length: 255 }).notNull(),
  details: text("details"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({
  itemEventsIndex: index("handoff_events_item_idx").on(table.itemId, table.createdAt),
  teamEventsIndex: index("handoff_events_team_idx").on(table.teamId, table.createdAt),
}));

export type HandoffItemEvent = typeof handoffItemEvents.$inferSelect;
export type InsertHandoffItemEvent = typeof handoffItemEvents.$inferInsert;

export const notifications = mysqlTable("notifications", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  teamId: int("teamId").notNull().references(() => teams.id, { onDelete: "cascade" }),
  itemId: int("itemId").references(() => handoffItems.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 140 }).notNull(),
  message: text("message").notNull(),
  type: varchar("type", { length: 40 }).default("info").notNull(),
  read: boolean("read").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({
  userNotificationsIndex: index("notifications_user_idx").on(table.userId, table.read, table.createdAt),
}));

export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = typeof notifications.$inferInsert;
