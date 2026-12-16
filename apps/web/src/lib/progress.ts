"use client";

import { useSyncExternalStore } from "react";
import { API_URL } from "./api";

export interface LessonProgress {
  lastStep: number;
  maxStep: number;
  completed: boolean;
}
export type ProgressMap = Record<string, LessonProgress>;

const KEY = "atlas:progress:v1";
const CLIENT_KEY = "atlas:client-id";
const EMPTY: ProgressMap = {};

let state: ProgressMap = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function safeSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode / quota — progress just won't persist locally */
  }
}

function clientId(): string {
  let id = safeGet(CLIENT_KEY);
  if (!id) {
    id = crypto.randomUUID();
    safeSet(CLIENT_KEY, id);
  }
  return id;
}

function emit() {
  listeners.forEach((l) => l());
}

function ensureLoaded() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    state = JSON.parse(safeGet(KEY) ?? "{}") as ProgressMap;
  } catch {
    state = {};
  }
  // Merge anything the server knows about this browser's id (e.g. after a partial clear).
  fetch(`${API_URL}/progress/${clientId()}`)
    .then((r) => (r.ok ? (r.json() as Promise<ProgressMap>) : null))
    .then((remote) => {
      if (!remote) return;
      const merged: ProgressMap = { ...state };
      for (const [id, p] of Object.entries(remote)) {
        const local = merged[id];
        merged[id] = local
          ? { lastStep: local.lastStep, maxStep: Math.max(local.maxStep, p.maxStep), completed: local.completed || p.completed }
          : p;
      }
      state = merged;
      safeSet(KEY, JSON.stringify(state));
      emit();
    })
    .catch(() => {});
}

const pending = new Map<string, ReturnType<typeof setTimeout>>();
function syncToServer(lessonId: string) {
  clearTimeout(pending.get(lessonId));
  pending.set(
    lessonId,
    setTimeout(() => {
      const p = state[lessonId];
      if (!p) return;
      fetch(`${API_URL}/progress/${clientId()}/${encodeURIComponent(lessonId)}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(p),
      }).catch(() => {});
    }, 800),
  );
}

/**
 * Record a visit to `step`. By default reaching the last step completes the lesson;
 * pass `complete` to decide explicitly (the Protocol Explorer completes only when played to the end).
 */
export function recordStep(lessonId: string, step: number, totalSteps: number, complete?: boolean) {
  ensureLoaded();
  const prev = state[lessonId];
  const next: LessonProgress = {
    lastStep: step,
    maxStep: Math.max(prev?.maxStep ?? 0, step),
    completed: (prev?.completed ?? false) || (complete ?? step >= totalSteps - 1),
  };
  if (prev && prev.lastStep === next.lastStep && prev.maxStep === next.maxStep && prev.completed === next.completed) return;
  state = { ...state, [lessonId]: next };
  safeSet(KEY, JSON.stringify(state));
  emit();
  syncToServer(lessonId);
}

export function resetProgress() {
  state = {};
  safeSet(KEY, "{}");
  emit();
}

function subscribe(cb: () => void) {
  ensureLoaded();
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useProgress(): ProgressMap {
  return useSyncExternalStore(subscribe, () => state, () => EMPTY);
}
