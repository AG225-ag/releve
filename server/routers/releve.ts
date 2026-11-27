import { randomBytes } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  handoffItems,
  handoffItemEvents,
  notifications,
  teamMembers,
  teams,
  users,
} from "../../drizzle/schema";
import {
  assertMemberOfTeam,
  checkRolePermission,
  getActiveMembership,
  getUserTeams,
  getWorkspace,
  recordItemEvent,
  requireDatabase,
  sendNotification,
} from "../releveDb";
import { updateUserActiveTeam } from "../db";
import { protectedProcedure, router } from "../_core/trpc";

async function requireMembership(userId: number, targetTeamId?: number) {
  const membership = await getActiveMembership(userId, targetTeamId);
  if (!membership) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Crée ou rejoins une équipe avant de continuer.",
    });
  }
  return membership;
}

const itemStatus = z.enum(["pending", "acknowledged", "completed", "cancelled"]);
const itemPriority = z.enum(["low", "normal", "high", "urgent"]);

export const releveRouter = router({
  /**
   * Get workspace data for active team or requested team
   */
  workspace: protectedProcedure
    .input(z.object({ teamId: z.number().int().positive().optional() }).optional())
    .query(({ ctx, input }) => getWorkspace(ctx.user.id, input?.teamId)),

  /**
   * List all teams the user belongs to
   */
  myTeams: protectedProcedure.query(({ ctx }) => getUserTeams(ctx.user.id)),

  /**
   * Switch the active team
   */
  switchTeam: protectedProcedure
    .input(z.object({ teamId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const isMember = await assertMemberOfTeam(input.teamId, ctx.user.id);
      if (!isMember) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Tu ne fais pas partie de cette équipe." });
      }
      await updateUserActiveTeam(ctx.user.id, input.teamId);
      return getWorkspace(ctx.user.id, input.teamId);
    }),

  /**
   * Create a new team (multi-team supported)
   */
  createTeam: protectedProcedure
    .input(
      z.object({
        name: z.string().trim().min(2, "Le nom doit contenir au moins 2 caractères.").max(80),
        description: z.string().trim().max(500).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDatabase();
      const inviteCode = randomBytes(4).toString("hex").toUpperCase();

      const createdTeamId = await db.transaction(async tx => {
        const [created] = await tx
          .insert(teams)
          .values({
            name: input.name,
            description: input.description || null,
            inviteCode,
            inviteCodeRevoked: false,
            ownerId: ctx.user.id,
          })
          .$returningId();

        await tx.insert(teamMembers).values({
          teamId: created.id,
          userId: ctx.user.id,
          role: "owner",
        });

        return created.id;
      });

      await updateUserActiveTeam(ctx.user.id, createdTeamId);
      return getWorkspace(ctx.user.id, createdTeamId);
    }),

  /**
   * Join a team via invite code with expiration & revocation validation
   */
  joinTeam: protectedProcedure
    .input(
      z.object({
        code: z
          .string()
          .trim()
          .min(4)
          .max(12)
          .transform(val => val.toUpperCase()),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDatabase();

      const [team] = await db
        .select()
        .from(teams)
        .where(eq(teams.inviteCode, input.code))
        .limit(1);

      if (!team) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Ce code d’équipe est introuvable." });
      }

      if (team.inviteCodeRevoked) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Ce code d’invitation a été révoqué par le responsable de l’équipe.",
        });
      }

      if (team.inviteCodeExpiresAt && new Date(team.inviteCodeExpiresAt) < new Date()) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Ce code d’invitation a expiré. Demande un nouveau code au responsable.",
        });
      }

      if (team.inviteCodeMaxUses && team.inviteCodeUsesCount >= team.inviteCodeMaxUses) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Le nombre maximal d’utilisations de ce code d’invitation a été atteint.",
        });
      }

      // Check if already a member of this specific team
      const existing = await assertMemberOfTeam(team.id, ctx.user.id);
      if (existing) {
        await updateUserActiveTeam(ctx.user.id, team.id);
        return getWorkspace(ctx.user.id, team.id);
      }

      await db.transaction(async tx => {
        await tx.insert(teamMembers).values({
          teamId: team.id,
          userId: ctx.user.id,
          role: "member",
        });

        await tx
          .update(teams)
          .set({ inviteCodeUsesCount: sql`${teams.inviteCodeUsesCount} + 1` })
          .where(eq(teams.id, team.id));

        // Send notification to team owner
        await sendNotification(tx, {
          userId: team.ownerId,
          teamId: team.id,
          title: "Nouveau membre",
          message: `${ctx.user.name || "Un nouvel équipier"} a rejoint votre équipe ${team.name}.`,
          type: "system",
        });
      });

      await updateUserActiveTeam(ctx.user.id, team.id);
      return getWorkspace(ctx.user.id, team.id);
    }),

  /**
   * Regenerate team invite code with optional expiry and usage limit (owner/admin only)
   */
  regenerateInviteCode: protectedProcedure
    .input(
      z.object({
        teamId: z.number().int().positive().optional(),
        expiresInDays: z.number().int().min(1).max(365).nullable().optional(),
        maxUses: z.number().int().min(1).max(1000).nullable().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const membership = await requireMembership(ctx.user.id, input.teamId);
      if (!checkRolePermission(membership.role, "admin")) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Seul un responsable ou gestionnaire peut renouveler le code d’invitation.",
        });
      }

      const db = await requireDatabase();
      const newCode = randomBytes(4).toString("hex").toUpperCase();
      let expiresAt: Date | null = null;
      if (input.expiresInDays) {
        expiresAt = new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000);
      }

      await db
        .update(teams)
        .set({
          inviteCode: newCode,
          inviteCodeRevoked: false,
          inviteCodeExpiresAt: expiresAt,
          inviteCodeMaxUses: input.maxUses ?? null,
          inviteCodeUsesCount: 0,
        })
        .where(eq(teams.id, membership.teamId));

      return {
        inviteCode: newCode,
        inviteCodeExpiresAt: expiresAt,
        inviteCodeRevoked: false,
      };
    }),

  /**
   * Revoke team invite code immediately (owner/admin only)
   */
  revokeInviteCode: protectedProcedure
    .input(z.object({ teamId: z.number().int().positive().optional() }))
    .mutation(async ({ ctx, input }) => {
      const membership = await requireMembership(ctx.user.id, input.teamId);
      if (!checkRolePermission(membership.role, "admin")) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Seul un responsable ou gestionnaire peut révoquer le code d’invitation.",
        });
      }

      const db = await requireDatabase();
      await db
        .update(teams)
        .set({ inviteCodeRevoked: true })
        .where(eq(teams.id, membership.teamId));

      return { success: true, revoked: true };
    }),

  /**
   * Update member role in team (owner only)
   */
  updateMemberRole: protectedProcedure
    .input(
      z.object({
        teamId: z.number().int().positive().optional(),
        targetUserId: z.number().int().positive(),
        role: z.enum(["admin", "member", "viewer"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const membership = await requireMembership(ctx.user.id, input.teamId);
      if (membership.role !== "owner") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Seul le responsable propriétaire de l’équipe peut modifier les rôles.",
        });
      }

      if (input.targetUserId === ctx.user.id) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Tu ne peux pas modifier ton propre rôle de responsable." });
      }

      const db = await requireDatabase();
      await db
        .update(teamMembers)
        .set({ role: input.role })
        .where(and(eq(teamMembers.teamId, membership.teamId), eq(teamMembers.userId, input.targetUserId)));

      return { success: true };
    }),

  /**
   * Remove member from team (owner/admin only)
   */
  removeMember: protectedProcedure
    .input(
      z.object({
        teamId: z.number().int().positive().optional(),
        targetUserId: z.number().int().positive(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const membership = await requireMembership(ctx.user.id, input.teamId);
      if (!checkRolePermission(membership.role, "admin")) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Seul un responsable ou gestionnaire peut retirer un membre.",
        });
      }

      if (input.targetUserId === ctx.user.id) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Utilise la fonction quitter l'équipe pour partir." });
      }

      const db = await requireDatabase();
      const targetMember = await assertMemberOfTeam(membership.teamId, input.targetUserId);
      if (!targetMember) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Membre introuvable dans cette équipe." });
      }

      if (targetMember.role === "owner") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Impossible de retirer le responsable de l’équipe." });
      }

      if (membership.role === "admin" && targetMember.role === "admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Un gestionnaire ne peut pas retirer un autre gestionnaire." });
      }

      await db
        .delete(teamMembers)
        .where(and(eq(teamMembers.teamId, membership.teamId), eq(teamMembers.userId, input.targetUserId)));

      return { success: true };
    }),

  /**
   * Leave current team
   */
  leaveTeam: protectedProcedure
    .input(z.object({ teamId: z.number().int().positive().optional() }))
    .mutation(async ({ ctx, input }) => {
      const membership = await requireMembership(ctx.user.id, input.teamId);
      if (membership.role === "owner") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Le responsable ne peut pas quitter l'équipe sans avoir transféré la propriété.",
        });
      }

      const db = await requireDatabase();
      await db
        .delete(teamMembers)
        .where(and(eq(teamMembers.teamId, membership.teamId), eq(teamMembers.userId, ctx.user.id)));

      // Clear active team if this was it
      await updateUserActiveTeam(ctx.user.id, null);
      return getWorkspace(ctx.user.id);
    }),

  /**
   * Create a new handoff consigne
   */
  createItem: protectedProcedure
    .input(
      z.object({
        teamId: z.number().int().positive().optional(),
        title: z.string().trim().min(2, "Ajoute un titre de deux caractères au minimum.").max(160),
        details: z.string().trim().max(5000).optional().default(""),
        category: z.string().trim().max(50).optional().default("Général"),
        priority: itemPriority.optional().default("normal"),
        dueDate: z.string().datetime().nullable().optional(),
        assignedTo: z.number().int().positive().nullable().optional(),
        attachments: z.string().max(20000).optional(), // JSON serialized
      })
    )
    .mutation(async ({ ctx, input }) => {
      const membership = await requireMembership(ctx.user.id, input.teamId);
      if (!checkRolePermission(membership.role, "member")) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Les observateurs ne peuvent pas créer de consigne." });
      }

      const db = await requireDatabase();
      const assignedTo = input.assignedTo ?? null;
      if (assignedTo !== null && !(await assertMemberOfTeam(membership.teamId, assignedTo))) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "La personne choisie n’appartient pas à cette équipe." });
      }

      const dueDate = input.dueDate ? new Date(input.dueDate) : null;

      const [created] = await db
        .insert(handoffItems)
        .values({
          teamId: membership.teamId,
          title: input.title,
          details: input.details || null,
          category: input.category || "Général",
          priority: input.priority || "normal",
          dueDate,
          assignedTo,
          createdBy: ctx.user.id,
          status: "pending",
          attachments: input.attachments || null,
        })
        .$returningId();

      // Record audit log event
      await recordItemEvent(db, {
        itemId: created.id,
        teamId: membership.teamId,
        userId: ctx.user.id,
        userName: ctx.user.name,
        eventType: "created",
        summary: "Consigne créée",
        details: `Titre : ${input.title} (Priorité : ${input.priority})`,
      });

      // Send notification if assigned
      if (assignedTo && assignedTo !== ctx.user.id) {
        await sendNotification(db, {
          userId: assignedTo,
          teamId: membership.teamId,
          itemId: created.id,
          title: "Nouvelle consigne assignée",
          message: `${ctx.user.name || "Un collègue"} vous a assigné : "${input.title}"`,
          type: "assignment",
        });
      }

      // If priority is urgent, notify team
      if (input.priority === "urgent") {
        const teamMembersList = await db
          .select({ userId: teamMembers.userId })
          .from(teamMembers)
          .where(and(eq(teamMembers.teamId, membership.teamId), sql`${teamMembers.userId} != ${ctx.user.id}`));

        for (const m of teamMembersList) {
          await sendNotification(db, {
            userId: m.userId,
            teamId: membership.teamId,
            itemId: created.id,
            title: "URGENT : Nouvelle consigne prioritaire",
            message: `Consigne urgente ajoutée : "${input.title}"`,
            type: "urgent",
          });
        }
      }

      return { success: true, id: created.id };
    }),

  /**
   * Update an existing consigne's details/priority/due date
   */
  updateItem: protectedProcedure
    .input(
      z.object({
        teamId: z.number().int().positive().optional(),
        itemId: z.number().int().positive(),
        title: z.string().trim().min(2).max(160).optional(),
        details: z.string().trim().max(5000).optional(),
        category: z.string().trim().max(50).optional(),
        priority: itemPriority.optional(),
        dueDate: z.string().datetime().nullable().optional(),
        attachments: z.string().max(20000).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const membership = await requireMembership(ctx.user.id, input.teamId);
      if (!checkRolePermission(membership.role, "member")) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Permissions insuffisantes." });
      }

      const db = await requireDatabase();
      const [item] = await db
        .select()
        .from(handoffItems)
        .where(and(eq(handoffItems.id, input.itemId), eq(handoffItems.teamId, membership.teamId)))
        .limit(1);

      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Cette consigne est introuvable." });

      const updates: Partial<typeof handoffItems.$inferInsert> = { updatedAt: new Date() };
      const changes: string[] = [];

      if (input.title !== undefined && input.title !== item.title) {
        updates.title = input.title;
        changes.push(`Titre modifié`);
      }
      if (input.details !== undefined && input.details !== item.details) {
        updates.details = input.details;
        changes.push(`Détails mis à jour`);
      }
      if (input.category !== undefined && input.category !== item.category) {
        updates.category = input.category;
        changes.push(`Catégorie : ${input.category}`);
      }
      if (input.priority !== undefined && input.priority !== item.priority) {
        updates.priority = input.priority;
        changes.push(`Priorité : ${item.priority} ➔ ${input.priority}`);
      }
      if (input.dueDate !== undefined) {
        updates.dueDate = input.dueDate ? new Date(input.dueDate) : null;
        changes.push(`Échéance mise à jour`);
      }
      if (input.attachments !== undefined) {
        updates.attachments = input.attachments;
        changes.push(`Pièces jointes modifiées`);
      }

      if (changes.length > 0) {
        await db
          .update(handoffItems)
          .set(updates)
          .where(and(eq(handoffItems.id, item.id), eq(handoffItems.teamId, membership.teamId)));

        await recordItemEvent(db, {
          itemId: item.id,
          teamId: membership.teamId,
          userId: ctx.user.id,
          userName: ctx.user.name,
          eventType: "updated",
          summary: "Consigne modifiée",
          details: changes.join(", "),
        });
      }

      return { success: true };
    }),

  /**
   * Assign or reassign a consigne
   */
  assignItem: protectedProcedure
    .input(
      z.object({
        teamId: z.number().int().positive().optional(),
        itemId: z.number().int().positive(),
        assignedTo: z.number().int().positive().nullable(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const membership = await requireMembership(ctx.user.id, input.teamId);
      if (!checkRolePermission(membership.role, "member")) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Permissions insuffisantes." });
      }

      const db = await requireDatabase();
      const [item] = await db
        .select()
        .from(handoffItems)
        .where(and(eq(handoffItems.id, input.itemId), eq(handoffItems.teamId, membership.teamId)))
        .limit(1);

      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Cette consigne est introuvable." });
      if (item.status === "completed" || item.status === "cancelled") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Une consigne clôturée ne peut plus être assignée." });
      }

      if (input.assignedTo !== null && !(await assertMemberOfTeam(membership.teamId, input.assignedTo))) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "La personne choisie n’appartient pas à cette équipe." });
      }

      await db
        .update(handoffItems)
        .set({ assignedTo: input.assignedTo, updatedAt: new Date() })
        .where(and(eq(handoffItems.id, item.id), eq(handoffItems.teamId, membership.teamId)));

      let assigneeName = "Non assigné";
      if (input.assignedTo) {
        const assignedUser = await db.select({ name: users.name }).from(users).where(eq(users.id, input.assignedTo)).limit(1);
        assigneeName = assignedUser[0]?.name || "Membre";

        if (input.assignedTo !== ctx.user.id) {
          await sendNotification(db, {
            userId: input.assignedTo,
            teamId: membership.teamId,
            itemId: item.id,
            title: "Consigne assignée",
            message: `${ctx.user.name || "Un collègue"} vous a assigné : "${item.title}"`,
            type: "assignment",
          });
        }
      }

      await recordItemEvent(db, {
        itemId: item.id,
        teamId: membership.teamId,
        userId: ctx.user.id,
        userName: ctx.user.name,
        eventType: "assigned",
        summary: `Assignation : ${assigneeName}`,
      });

      return { success: true };
    }),

  /**
   * Set status with CERTIFIED ACKNOWLEDGMENT ("Accusé de lecture certifié / Émargement numérique")
   */
  setStatus: protectedProcedure
    .input(
      z.object({
        teamId: z.number().int().positive().optional(),
        itemId: z.number().int().positive(),
        status: itemStatus,
        acknowledgmentSignature: z.string().trim().max(500).optional(),
        statusReason: z.string().trim().max(1000).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const membership = await requireMembership(ctx.user.id, input.teamId);
      if (!checkRolePermission(membership.role, "member")) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Les observateurs ne peuvent pas modifier les états." });
      }

      const db = await requireDatabase();
      const [item] = await db
        .select()
        .from(handoffItems)
        .where(and(eq(handoffItems.id, input.itemId), eq(handoffItems.teamId, membership.teamId)))
        .limit(1);

      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Cette consigne est introuvable." });

      const now = new Date();
      const updates: Partial<typeof handoffItems.$inferInsert> = {
        status: input.status,
        updatedAt: now,
      };

      let eventSummary = "";
      let eventDetails: string | null = null;

      if (input.status === "acknowledged") {
        // Certified read receipt: records that the user has certified reading and acknowledging the consigne
        updates.acknowledgedAt = now;
        updates.acknowledgedByUserId = ctx.user.id;

        const isAssigned = item.assignedTo === ctx.user.id;
        const certText = input.acknowledgmentSignature?.trim() ||
          (isAssigned
            ? `Accusé de lecture certifié par l'assigné(e) ${ctx.user.name || "Équipier"}`
            : `Prise en charge par ${ctx.user.name || "Équipier"} au nom de l'équipe`);

        updates.acknowledgmentSignature = certText;
        eventSummary = "Prise de connaissance certifiée (Émargement)";
        eventDetails = certText;

        // If another member acknowledged, notify the assigned user
        if (item.assignedTo && item.assignedTo !== ctx.user.id) {
          await sendNotification(db, {
            userId: item.assignedTo,
            teamId: membership.teamId,
            itemId: item.id,
            title: "Consigne prise en charge",
            message: `${ctx.user.name || "Un collègue"} a pris en charge "${item.title}".`,
            type: "status_change",
          });
        }
      } else if (input.status === "completed") {
        updates.completedAt = now;
        eventSummary = "Consigne terminée et clôturée";
        if (input.statusReason) {
          updates.statusReason = input.statusReason;
          eventDetails = `Note de clôture : ${input.statusReason}`;
        }
      } else if (input.status === "cancelled") {
        updates.statusReason = input.statusReason || "Annulée";
        eventSummary = "Consigne annulée";
        eventDetails = `Motif : ${input.statusReason || "Non précisé"}`;
      } else if (input.status === "pending") {
        updates.acknowledgedAt = null;
        updates.acknowledgedByUserId = null;
        updates.acknowledgmentSignature = null;
        updates.completedAt = null;
        eventSummary = "Remise en attente";
      }

      await db
        .update(handoffItems)
        .set(updates)
        .where(and(eq(handoffItems.id, item.id), eq(handoffItems.teamId, membership.teamId)));

      await recordItemEvent(db, {
        itemId: item.id,
        teamId: membership.teamId,
        userId: ctx.user.id,
        userName: ctx.user.name,
        eventType: input.status,
        summary: eventSummary,
        details: eventDetails,
      });

      return { success: true };
    }),

  /**
   * Reopen a completed or cancelled consigne
   */
  reopenItem: protectedProcedure
    .input(
      z.object({
        teamId: z.number().int().positive().optional(),
        itemId: z.number().int().positive(),
        reason: z.string().trim().min(3, "Indiquez un motif de réouverture.").max(1000),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const membership = await requireMembership(ctx.user.id, input.teamId);
      if (!checkRolePermission(membership.role, "member")) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Permissions insuffisantes." });
      }

      const db = await requireDatabase();
      const [item] = await db
        .select()
        .from(handoffItems)
        .where(and(eq(handoffItems.id, input.itemId), eq(handoffItems.teamId, membership.teamId)))
        .limit(1);

      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Cette consigne est introuvable." });

      const now = new Date();
      await db
        .update(handoffItems)
        .set({
          status: "pending",
          completedAt: null,
          statusReason: `Réouvert : ${input.reason}`,
          updatedAt: now,
        })
        .where(and(eq(handoffItems.id, item.id), eq(handoffItems.teamId, membership.teamId)));

      await recordItemEvent(db, {
        itemId: item.id,
        teamId: membership.teamId,
        userId: ctx.user.id,
        userName: ctx.user.name,
        eventType: "reopened",
        summary: "Consigne réouverte",
        details: `Motif : ${input.reason}`,
      });

      return { success: true };
    }),

  /**
   * Delete consigne (admin/owner or creator if still pending)
   */
  deleteItem: protectedProcedure
    .input(
      z.object({
        teamId: z.number().int().positive().optional(),
        itemId: z.number().int().positive(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const membership = await requireMembership(ctx.user.id, input.teamId);
      const db = await requireDatabase();

      const [item] = await db
        .select()
        .from(handoffItems)
        .where(and(eq(handoffItems.id, input.itemId), eq(handoffItems.teamId, membership.teamId)))
        .limit(1);

      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Cette consigne est introuvable." });

      const isAdmin = checkRolePermission(membership.role, "admin");
      const isCreator = item.createdBy === ctx.user.id && item.status === "pending";

      if (!isAdmin && !isCreator) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Seul un responsable ou gestionnaire peut supprimer cette consigne.",
        });
      }

      await db
        .delete(handoffItems)
        .where(and(eq(handoffItems.id, item.id), eq(handoffItems.teamId, membership.teamId)));

      return { success: true };
    }),

  /**
   * Get detailed audit trail timeline for an item
   */
  getItemEvents: protectedProcedure
    .input(
      z.object({
        teamId: z.number().int().positive().optional(),
        itemId: z.number().int().positive(),
      })
    )
    .query(async ({ ctx, input }) => {
      const membership = await requireMembership(ctx.user.id, input.teamId);
      const db = await requireDatabase();

      const events = await db
        .select()
        .from(handoffItemEvents)
        .where(and(eq(handoffItemEvents.itemId, input.itemId), eq(handoffItemEvents.teamId, membership.teamId)))
        .orderBy(desc(handoffItemEvents.createdAt));

      return events;
    }),

  /**
   * Mark all notifications as read
   */
  markNotificationsAsRead: protectedProcedure
    .input(z.object({ teamId: z.number().int().positive().optional() }).optional())
    .mutation(async ({ ctx, input }) => {
      const membership = await requireMembership(ctx.user.id, input?.teamId);
      const db = await requireDatabase();

      await db
        .update(notifications)
        .set({ read: true })
        .where(and(eq(notifications.userId, ctx.user.id), eq(notifications.teamId, membership.teamId)));

      return { success: true };
    }),
});
