import type { Account } from "./account";

let account: Account | null = null;
const listeners = new Set<() => void>();

export function getPreviewAccount() {
  return account;
}

export function subscribePreviewAccount(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function choosePreviewAccount(next: Account | null) {
  account = next;
  listeners.forEach((listener) => listener());
}
