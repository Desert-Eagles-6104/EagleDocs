import React, { useEffect, useState } from "react";
import type { JoinRequest } from "../account";
import type { SignedIn } from "./AccountScope";
import { DataTable } from "./DashboardVisuals";
import styles from "./dashboard.module.css";

export function JoinRequests({
  account,
  service,
  onApproved,
}: SignedIn & { onApproved: () => void }) {
  const [requests, setRequests] = useState<JoinRequest[]>();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void service.joinRequests(account).then(
      (result) => {
        if (active) setRequests(result);
      },
      () => {
        if (active) setError("לא הצלחנו לטעון את בקשות ההצטרפות.");
      },
    );
    return () => {
      active = false;
    };
  }, [account, service]);

  async function approve(request: JoinRequest) {
    setBusy(request.uid);
    setError("");
    try {
      await service.approveJoin(account, request);
      onApproved();
    } catch {
      setError("הבקשה לא אושרה. רעננו את הלוח כדי לבדוק אם היא עדיין ממתינה.");
    } finally {
      setBusy("");
    }
  }

  return (
    <section className={styles.section}>
      <h2>בקשות הצטרפות</h2>
      {error && <p role="alert">{error}</p>}
      {!requests && !error && <p role="status">טוענים בקשות הצטרפות…</p>}
      {requests?.length === 0 && <p>אין בקשות ממתינות כרגע.</p>}
      {requests && requests.length > 0 && (
        <div className={styles.card}>
          <p>בדקו שהחשבון מוכר לכם לפני אישור החברות כתלמיד/ה.</p>
          <DataTable
            label="בקשות הצטרפות לקבוצה 6104"
            headings={["שם", "זהות GitHub", "שיוך לקבוצה"]}
          >
            {requests.map((request) => (
              <tr key={request.uid}>
                <td>
                  <bdi>{request.name}</bdi>
                </td>
                <td>
                  {request.githubId ? (
                    <a
                      href={`https://api.github.com/user/${encodeURIComponent(request.githubId)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      פרטי החשבון ב־GitHub
                    </a>
                  ) : (
                    "חשבון הדגמה"
                  )}
                </td>
                <td>
                  <button
                    type="button"
                    className="button button--secondary button--sm"
                    aria-label={`אישור הצטרפות עבור ${request.name}`}
                    disabled={Boolean(busy)}
                    onClick={() => void approve(request)}
                  >
                    {busy === request.uid ? "מאשרים…" : "אישור"}
                  </button>
                </td>
              </tr>
            ))}
          </DataTable>
        </div>
      )}
    </section>
  );
}
