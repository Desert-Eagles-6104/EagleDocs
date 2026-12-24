import React, { useEffect, useState } from "react";
import type { SignedIn } from "./AccountScope";
import styles from "./account.module.css";

export function JoinTeam({ account, service }: SignedIn) {
  const [status, setStatus] = useState<
    "loading" | "available" | "pending" | "unavailable"
  >("loading");
  const [name, setName] = useState(
    account.name === "חבר/ת EagleDocs" ? "" : account.name.slice(0, 100),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void service.joinRequested(account).then(
      (pending) => {
        if (active) setStatus(pending ? "pending" : "available");
      },
      () => {
        if (active) setStatus("unavailable");
      },
    );
    return () => {
      active = false;
    };
  }, [account, service]);

  async function changeRequest() {
    setBusy(true);
    setError("");
    try {
      if (status === "pending") {
        await service.cancelJoin(account);
        setStatus("available");
      } else {
        await service.requestJoin(account, name);
        setStatus("pending");
      }
    } catch {
      setError("לא הצלחנו לעדכן את הבקשה. פתחו שוב את התפריט ונסו מחדש.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.notice}>
      {status === "loading" && <p role="status">בודקים בקשת הצטרפות…</p>}
      {status === "unavailable" && <p>בקשות הצטרפות אינן זמינות כרגע.</p>}
      {status === "pending" && (
        <>
          <p role="status">הבקשה לקבוצה 6104 ממתינה לאישור מנטור.</p>
          <button
            type="button"
            className="button button--outline button--secondary button--sm"
            disabled={busy}
            onClick={() => void changeRequest()}
          >
            ביטול בקשה
          </button>
        </>
      )}
      {status === "available" && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy && name.trim()) void changeRequest();
          }}
        >
          <label className={styles["join-name"]}>
            שם לזיהוי על ידי המנטורים
            <input
              value={name}
              maxLength={100}
              required
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <p>המנטורים יקבלו את השם ואת מזהה חשבון ה־GitHub שלך.</p>
          <button
            type="submit"
            className="button button--secondary button--sm"
            disabled={busy || !name.trim()}
          >
            בקשת הצטרפות לקבוצה 6104
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
