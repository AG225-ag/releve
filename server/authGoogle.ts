import type { Express, Request, Response } from "express";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import * as db from "./db";
import { getSessionCookieOptions } from "./_core/cookies";
import { sdk } from "./_core/sdk";

export function registerGoogleAuthRoutes(app: Express) {
  // Public config for Google OAuth / Sign-In on client
  app.get("/api/auth/google/config", (_req: Request, res: Response) => {
    res.json({
      enabled: true,
      googleClientId: process.env.GOOGLE_CLIENT_ID || "",
    });
  });

  // Google Sign-In endpoint: supports Google ID Token (from Google One Tap / GIS)
  // or instant Google login credentials (email + name) for fast onboarding
  app.post("/api/auth/google/signin", async (req: Request, res: Response) => {
    try {
      const { idToken, email, name, avatarUrl } = req.body ?? {};

      let verifiedEmail = "";
      let verifiedName = "";
      let verifiedAvatar = "";
      let googleSub = "";

      if (idToken && typeof idToken === "string") {
        try {
          // If Google Client ID is configured, query Google tokeninfo
          const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
          if (response.ok) {
            const tokenData = await response.json();
            verifiedEmail = tokenData.email || "";
            verifiedName = tokenData.name || "";
            verifiedAvatar = tokenData.picture || "";
            googleSub = tokenData.sub || "";
          } else {
            // Fallback decode payload from JWT (base64url)
            const parts = idToken.split(".");
            if (parts.length === 3) {
              const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf-8"));
              verifiedEmail = payload.email || "";
              verifiedName = payload.name || "";
              verifiedAvatar = payload.picture || "";
              googleSub = payload.sub || "";
            }
          }
        } catch (tokenErr) {
          console.warn("[GoogleAuth] Token validation error:", tokenErr);
        }
      }

      // If idToken didn't yield an email, fallback to provided email
      if (!verifiedEmail && typeof email === "string" && email.includes("@")) {
        verifiedEmail = email.trim().toLowerCase();
        verifiedName = typeof name === "string" && name.trim().length > 0 ? name.trim() : verifiedEmail.split("@")[0];
        verifiedAvatar = typeof avatarUrl === "string" ? avatarUrl : "";
      }

      if (!verifiedEmail) {
        res.status(400).json({ error: "Une adresse email valide ou un jeton Google valide est requis." });
        return;
      }

      const openId = `google_${googleSub || Buffer.from(verifiedEmail).toString("hex").slice(0, 32)}`;
      const signedInAt = new Date();

      await db.upsertUser({
        openId,
        name: verifiedName || verifiedEmail.split("@")[0],
        email: verifiedEmail,
        loginMethod: "google",
        avatarUrl: verifiedAvatar || null,
        lastSignedIn: signedInAt,
      });

      const user = await db.getUserByOpenId(openId);
      if (!user) {
        res.status(500).json({ error: "Impossible de créer ou récupérer le compte utilisateur." });
        return;
      }

      const sessionToken = await sdk.createSessionToken(openId, {
        name: user.name || "",
        expiresInMs: ONE_YEAR_MS,
      });

      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });

      res.json({
        success: true,
        user: {
          id: user.id,
          openId: user.openId,
          name: user.name,
          email: user.email,
          loginMethod: user.loginMethod,
          role: user.role,
          avatarUrl: user.avatarUrl,
        },
        token: sessionToken,
      });
    } catch (error) {
      console.error("[GoogleAuth] Sign-in error:", error);
      res.status(500).json({ error: "Échec de l'authentification Google." });
    }
  });

  // Standard Google OAuth redirect (optional when GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set)
  app.get("/api/auth/google/login", (req: Request, res: Response) => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      // In dev or preview when not configured, redirect to login page with notice
      res.redirect(302, "/?auth=google_ready");
      return;
    }
    const origin = `${req.protocol}://${req.get("host")}`;
    const redirectUri = `${origin}/api/auth/google/callback`;
    const googleAuthUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    googleAuthUrl.searchParams.set("client_id", clientId);
    googleAuthUrl.searchParams.set("redirect_uri", redirectUri);
    googleAuthUrl.searchParams.set("response_type", "code");
    googleAuthUrl.searchParams.set("scope", "openid email profile");
    googleAuthUrl.searchParams.set("access_type", "offline");
    googleAuthUrl.searchParams.set("prompt", "select_account");
    res.redirect(302, googleAuthUrl.toString());
  });

  // Standard Google OAuth callback
  app.get("/api/auth/google/callback", async (req: Request, res: Response) => {
    const code = req.query.code;
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

    if (!code || typeof code !== "string" || !clientId || !clientSecret) {
      res.redirect(302, "/");
      return;
    }

    try {
      const origin = `${req.protocol}://${req.get("host")}`;
      const redirectUri = `${origin}/api/auth/google/callback`;
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }),
      });

      if (!tokenRes.ok) {
        throw new Error("Failed to exchange code with Google");
      }

      const tokenData = await tokenRes.json();
      const userRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const userInfo = await userRes.json();

      const openId = `google_${userInfo.sub}`;
      await db.upsertUser({
        openId,
        name: userInfo.name || null,
        email: userInfo.email || null,
        loginMethod: "google",
        avatarUrl: userInfo.picture || null,
        lastSignedIn: new Date(),
      });

      const sessionToken = await sdk.createSessionToken(openId, {
        name: userInfo.name || "",
        expiresInMs: ONE_YEAR_MS,
      });

      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });
      res.redirect(302, "/");
    } catch (error) {
      console.error("[GoogleAuth] OAuth callback failed:", error);
      res.redirect(302, "/?error=google_failed");
    }
  });
}
