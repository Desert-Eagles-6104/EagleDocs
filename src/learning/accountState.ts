import type { Account } from "./account";

export interface AccountState {
  account: Account | null;
  generation: number;
}

export function transitionAccount(
  previous: AccountState,
  account: Account | null,
): AccountState {
  return {
    account,
    generation:
      previous.generation + Number(previous.account?.uid !== account?.uid),
  };
}
