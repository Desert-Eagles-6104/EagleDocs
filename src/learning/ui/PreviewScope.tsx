import React, { useSyncExternalStore } from "react";
import { useCatalog } from "../catalog";
import { createPreview } from "../preview";
import type { ScopeProps } from "./AccountScope";
import { AccountCard } from "./AccountCard";
import {
  choosePreviewAccount,
  getPreviewAccount,
  subscribePreviewAccount,
} from "../previewAccount";

let preview: ReturnType<typeof createPreview> | undefined;
export default function PreviewScope({ children, showAccount }: ScopeProps) {
  const { lessons } = useCatalog();
  const current = useSyncExternalStore(
    subscribePreviewAccount,
    getPreviewAccount,
  );
  preview ??= createPreview(
    lessons.flatMap(({ questions }) => questions),
    Date.now(),
  );
  const { service, student, mentor } = preview;
  const session = current ? { account: current, service } : null;
  return (
    <>
      {showAccount && (
        <AccountCard
          session={session}
          demo
          notice={<p>נתוני דוגמה בדפדפן. טעינה מחדש מאפסת את ההדגמה.</p>}
        >
          <label>
            החלפת חשבון הדגמה{" "}
            <select
              value={current?.uid ?? ""}
              onChange={(event) => {
                const uid = event.target.value;
                choosePreviewAccount(
                  [student, mentor].find(
                    (candidate) => candidate.uid === uid,
                  ) ?? null,
                );
              }}
            >
              <option value="">אורח</option>
              <option value={student.uid}>{student.name}</option>
              <option value={mentor.uid}>{mentor.name}</option>
            </select>
          </label>
        </AccountCard>
      )}
      <React.Fragment key={current?.uid ?? "guest"}>
        {children?.(session)}
      </React.Fragment>
    </>
  );
}
