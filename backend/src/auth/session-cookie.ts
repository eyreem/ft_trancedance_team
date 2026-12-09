import type { Response } from "express";
import { SESSION_COOKIE_NAME, SESSION_TTL_MS } from "./auth.service.js";

export function setSessionCookie(response: Response, token: string): void {
  response.cookie(SESSION_COOKIE_NAME, token, {
    ...cookieOptions(),
    maxAge: SESSION_TTL_MS,
  });
}

export function clearSessionCookie(response: Response): void {
  response.clearCookie(SESSION_COOKIE_NAME, cookieOptions());
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure:
      process.env.NODE_ENV === "production" ||
      process.env.SESSION_COOKIE_SECURE === "true" ||
      (process.env.SESSION_COOKIE_SECURE !== "false" &&
        process.env.FRONTEND_ORIGIN?.startsWith("https://") === true),
    sameSite: "lax" as const,
    path: "/",
  };
}
