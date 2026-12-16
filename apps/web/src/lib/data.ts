import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import type { ModuleWithLessons } from "@atlas/content";
import { ApiError, getLesson, getModules } from "./api";
import { getLocale } from "./locale";

/**
 * Request-time data loaders. `connection()` marks them dynamic so builds never depend
 * on the API being reachable; callers render them inside <Suspense>.
 */
export const loadModules = cache(async (): Promise<ModuleWithLessons[]> => {
  await connection();
  const locale = await getLocale();
  try {
    return await getModules(locale);
  } catch (e) {
    console.error("[atlas] failed to load modules:", (e as Error).message);
    return [];
  }
});

export const loadLesson = cache(async (id: string) => {
  await connection();
  const locale = await getLocale();
  try {
    return await getLesson(id, locale);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
});
