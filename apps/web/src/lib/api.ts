import type { LessonSummary, ModuleDef, ModuleWithLessons, Lesson, SearchHit } from "@atlas/content";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
/** Server-side base URL (can differ inside Docker / private networks). */
const SERVER_API_URL = process.env.API_URL ?? API_URL;

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function apiGet<T>(path: string, init?: RequestInit): Promise<T> {
  const base = typeof window === "undefined" ? SERVER_API_URL : API_URL;
  const res = await fetch(`${base}${path}`, { ...init, headers: { accept: "application/json", ...init?.headers } });
  if (!res.ok) throw new ApiError(res.status, `${res.status} ${res.statusText} — GET ${path}`);
  return res.json() as Promise<T>;
}

export interface LessonResponse {
  lesson: Lesson;
  module: ModuleDef;
  position: { index: number; total: number };
  prev: { id: string; title: string } | null;
  next: { id: string; title: string } | null;
}

const langQ = (lang?: string) => (lang && lang !== "en" ? `lang=${lang}` : "");

export const getModules = (lang?: string) => apiGet<ModuleWithLessons[]>(`/modules${langQ(lang) ? `?${langQ(lang)}` : ""}`);
export const getLesson = (id: string, lang?: string) =>
  apiGet<LessonResponse>(`/lessons/${encodeURIComponent(id)}${langQ(lang) ? `?${langQ(lang)}` : ""}`);
export const searchLessons = (q: string, lang?: string, signal?: AbortSignal) =>
  apiGet<SearchHit[]>(`/search?q=${encodeURIComponent(q)}${langQ(lang) ? `&${langQ(lang)}` : ""}`, { signal });
export type { LessonSummary };
