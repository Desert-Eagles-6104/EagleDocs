/* global window, Event, StorageEvent */
import { useSyncExternalStore } from "react";

const storageKey = "eagledocs-pet-display";
const defaults = { quizzes: true, lessons: true, roam: false, speech: true };
const initial = JSON.stringify(defaults);
let temporary: string | undefined;

function snapshot() {
  try {
    return temporary ?? window.localStorage.getItem(storageKey) ?? initial;
  } catch {
    return temporary ?? initial;
  }
}

function subscribe(listener: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) listener();
  }
  window.addEventListener(storageKey, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(storageKey, listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function usePetDisplay() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => initial);
  try {
    const saved = JSON.parse(raw);
    return {
      quizzes: saved?.quizzes !== false,
      lessons: saved?.lessons !== false,
      roam: saved?.roam === true,
      speech: saved?.speech !== false,
    };
  } catch {
    return defaults;
  }
}

export function setPetDisplay(options: typeof defaults) {
  const value = JSON.stringify(options);
  try {
    window.localStorage.setItem(storageKey, value);
    temporary = undefined;
  } catch {
    temporary = value;
  }
  window.dispatchEvent(new Event(storageKey));
}
