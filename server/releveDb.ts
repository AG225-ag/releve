import { and, asc, desc, eq, gt, or, isNull } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { randomBytes } from "node:crypto";
import { getDb, getUserById, updateUserActiveTeam } from "./db";
import {
  handoffItems,
  handoffItemEvents,
  notifications,
  teamMembers,
  teams,
  users,
  type HandoffItem,
  type TeamMember,
} from "../drizzle/schema";

export function requireDatabase() {
  return getDb().then(db => {
    if (!db) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "La base de données n’est pas disponible.",
      });
    }
    return db;
  });
}

/**
 * Returns all teams the user is member of.
 */
export async function getUserTeams(userId: number) {
  const db = await requireDatabase();
  const rows = await db
    .select({
      id: teams.id,
      name: teams.name,
      description: teams.description,
      inviteCode: teams.inviteCode,
      inviteCodeExpiresAt: teams.inviteCodeExpiresAt,
      inviteCodeRevoked: teams.inviteCodeRevoked,
      role: teamMembers.role,
      joinedAt: teamMembers.joinedAt,
      ownerId: teams.ownerId,
    })
    .from(teamMembers)
    .innerJoin(teams, eq(teamMembers.teamId, teams.id))
    .where(eq(teamMembers.userId, userId))
    .orderBy(asc(teamMembers.joinedAt));

  return rows;
}

/**
 * Gets the active team membership for a user.
 * If targetTeamId is provided and the user belongs to it, uses that.
 * Otherwise uses the user's activeTeamId preference or the first team.
 */
export async function getActiveMembership(userId: number, targetTeamId?: number | null) {
  const db = await requireDatabase();
  const user = await getUserById(userId);

  const teamIdToLookFor = targetTeamId ?? user?.activeTeamId ?? null;

  if (teamIdToLookFor) {
    const [membership] = await db
      .select({
        teamId: teamMembers.teamId,
        userId: teamMembers.userId,
        role: teamMembers.role,
        teamName: teams.name,
        teamDescription: teams.description,
        inviteCode: teams.inviteCode,
        inviteCodeExpiresAt: teams.inviteCodeExpiresAt,
        inviteCodeRevoked: teams.inviteCodeRevoked,
        ownerId: teams.ownerId,
      })
      .from(teamMembers)
      .innerJoin(teams, eq(teamMembers.teamId, teams.id))
      .where(and(eq(teamMembers.userId, userId), eq(teamMembers.teamId, teamIdToLookFor)))
      .limit(1);

    if (membership) {
      if (user?.activeTeamId !== membership.teamId) {
        await updateUserActiveTeam(userId, membership.teamId);
      }
      return membership;
    }
  }

  // Fallback to first joined team
  const [firstMembership] = await db
    .select({
      teamId: teamMembers.teamId,
      userId: teamMembers.userId,
      role: teamMembers.role,
      teamName: teams.name,
      teamDescription: teams.description,
      inviteCode: teams.inviteCode,
      inviteCodeExpiresAt: teams.inviteCodeExpiresAt,
      inviteCodeRevoked: teams.inviteCodeRevoked,
      ownerId: teams.ownerId,
    })
    .from(teamMembers)
    .innerJoin(teams, eq(teamMembers.teamId, teams.id))
    .where(eq(teamMembers.userId, userId))
    .orderBy(asc(teamMembers.joinedAt))
    .limit(1);

  if (firstMembership && user?.activeTeamId !== firstMembership.teamId) {
    await updateUserActiveTeam(userId, firstMembership.teamId);
  }

  return firstMembership ?? null;
}

/**
 * Backwards compatibility helper for existing code.
 */
export async function getMembership(userId: number) {
  return getActiveMembership(userId);
}

/**
 * Checks if a user is a member of the given team.
 */
export async function assertMemberOfTeam(teamId: number, userId: number) {
  const db = await requireDatabase();
  const [member] = await db
    .select({ id: teamMembers.id, role: teamMembers.role })
    .from(teamMembers)
    .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)))
    .limit(1);
  return member ?? null;
}

/**
 * Verifies role permissions:
 * - 'owner' / 'admin' have full administrative control.
 * - 'member' can create, acknowledge, and resolve consignes.
 * - 'viewer' has read-only access.
 */
export function checkRolePermission(userRole: string, requiredLevel: "admin" | "member" | "viewer") {
  if (userRole === "owner") return true;
  if (userRole === "admin") return requiredLevel === "admin" || requiredLevel === "member" || requiredLevel === "viewer";
  if (userRole === "member") return requiredLevel === "member" || requiredLevel === "viewer";
  if (userRole === "viewer") return requiredLevel === "viewer";
  return false;
}

/**
 * Record an audit log event for a consigne.
 */
export async function recordItemEvent(
  db: any,
  params: {
    itemId: number;
    teamId: number;
    userId: number;
    userName?: string | null;
    eventType: string;
    summary: string;
    details?: string | null;
  }
) {
  await db.insert(handoffItemEvents).values({
    itemId: params.itemId,
    teamId: params.teamId,
    userId: params.userId,
    userName: params.userName || "Membre",
    eventType: params.eventType,
    summary: params.summary,
    details: params.details || null,
  });
}

/**
 * Creates an in-app notification.
 */
export async function sendNotification(
  db: any,
  params: {
    userId: number;
    teamId: number;
    itemId?: number | null;
    title: string;
    message: string;
    type?: string;
  }
) {
  await db.insert(notifications).values({
    userId: params.userId,
    teamId: params.teamId,
    itemId: params.itemId ?? null,
    title: params.title,
    message: params.message,
    type: params.type || "info",
    read: false,
  });
}

/**
 * Returns full workspace data for the active team.
 */
export async function getWorkspace(userId: number, targetTeamId?: number | null) {
  const membership = await getActiveMembership(userId, targetTeamId);
  const userTeams = await getUserTeams(userId);

  if (!membership) {
    return {
      team: null,
      userTeams,
      members: [],
      items: [],
      notifications: [],
    };
  }

  const db = await requireDatabase();
  const [memberRows, itemRows, notificationRows] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        avatarUrl: users.avatarUrl,
        role: teamMembers.role,
        joinedAt: teamMembers.joinedAt,
      })
      .from(teamMembers)
      .innerJoin(users, eq(teamMembers.userId, users.id))
      .where(eq(teamMembers.teamId, membership.teamId))
      .orderBy(asc(teamMembers.joinedAt)),
    db
      .select()
      .from(handoffItems)
      .where(eq(handoffItems.teamId, membership.teamId))
      .orderBy(desc(handoffItems.createdAt)),
    db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, userId), eq(notifications.teamId, membership.teamId)))
      .orderBy(desc(notifications.createdAt))
      .limit(30),
  ]);

  const nameById = new Map(
    memberRows.map(member => [
      member.id,
      member.name?.trim() || member.email?.split("@")[0] || "Membre",
    ])
  );

  return {
    team: {
      id: membership.teamId,
      name: membership.teamName,
      description: membership.teamDescription,
      inviteCode: membership.inviteCode,
      inviteCodeExpiresAt: membership.inviteCodeExpiresAt,
      inviteCodeRevoked: membership.inviteCodeRevoked,
      role: membership.role,
      isOwner: membership.role === "owner",
      isAdmin: membership.role === "owner" || membership.role === "admin",
    },
    userTeams: userTeams.map(t => ({
      id: t.id,
      name: t.name,
      role: t.role,
      isActive: t.id === membership.teamId,
    })),
    members: memberRows.map(member => ({
      id: member.id,
      name: member.name?.trim() || member.email?.split("@")[0] || "Membre",
      email: member.email,
      avatarUrl: member.avatarUrl,
      role: member.role,
      joinedAt: member.joinedAt,
    })),
    items: itemRows.map(item => ({
      ...item,
      assignedToName: item.assignedTo ? nameById.get(item.assignedTo) ?? null : null,
      createdByName: nameById.get(item.createdBy) ?? "Membre",
      acknowledgedByName: item.acknowledgedByUserId ? nameById.get(item.acknowledgedByUserId) ?? null : null,
    })),
    notifications: notificationRows,
  };
}
