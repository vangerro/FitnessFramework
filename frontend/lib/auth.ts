"use client";

export const TOKEN_KEY = "fitnessframework_token";
const REMEMBER_SECONDS = 60 * 60 * 24 * 30;

function readCookie(): string | null {
  const prefix = `${TOKEN_KEY}=`;
  const match = document.cookie.split("; ").find((item) => item.startsWith(prefix));
  if (!match) return null;
  return decodeURIComponent(match.slice(prefix.length));
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return (
    window.localStorage.getItem(TOKEN_KEY) ||
    window.sessionStorage.getItem(TOKEN_KEY) ||
    readCookie()
  );
}

export function setToken(token: string, remember = true) {
  if (typeof window === "undefined") return;
  clearToken();
  if (remember) {
    window.localStorage.setItem(TOKEN_KEY, token);
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${TOKEN_KEY}=${encodeURIComponent(token)}; Path=/; Max-Age=${REMEMBER_SECONDS}; SameSite=Lax${secure}`;
    return;
  }
  window.sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(TOKEN_KEY);
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${TOKEN_KEY}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}
