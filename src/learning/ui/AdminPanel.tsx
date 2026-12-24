/* global HTMLHeadingElement */
import React, { useEffect, useRef, useState } from "react";
import type { Account, TeamRole } from "../account";
import type {
  AdminDirectory,
  AdminService,
  Assignment,
  ManagedAccount,
  Team,
} from "../admin";
import { DataTable, Metric, Status } from "./DashboardVisuals";
import styles from "./dashboard.module.css";
import adminStyles from "./admin.module.css";

const roleLabel = { student: "תלמיד/ה", mentor: "מנטור/ית" };
const dateFormat = new Intl.DateTimeFormat("he-IL", { dateStyle: "short" });

function AccountEditor({
  user,
  teams,
  busy,
  assign,
  setDisabled,
}: {
  user: ManagedAccount;
  teams: Team[];
  busy: boolean;
  assign: (assignment: Assignment | null) => void;
  setDisabled: (disabled: boolean) => void;
}) {
  const [teamId, setTeamId] = useState(user.assignment?.teamId ?? "");
  const [role, setRole] = useState<TeamRole>(
    user.assignment?.role ?? "student",
  );
  const [confirmDisable, setConfirmDisable] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const changed =
    teamId !== (user.assignment?.teamId ?? "") ||
    Boolean(teamId && role !== user.assignment?.role);

  return (
    <section className={styles.card} aria-label={`עריכת ${user.name}`}>
      <h3 ref={heading} tabIndex={-1}>
        <bdi>{user.name}</bdi>
      </h3>
      <form
        className={adminStyles.controls}
        onSubmit={(event) => {
          event.preventDefault();
          if (changed && !busy) assign(teamId ? { teamId, role } : null);
        }}
      >
        <label>
          קבוצה
          <select
            value={teamId}
            onChange={(event) => setTeamId(event.target.value)}
          >
            <option value="">ללא שיוך</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.teamName} · {team.teamNumber}
              </option>
            ))}
          </select>
        </label>
        <label>
          תפקיד בקבוצה
          <select
            value={role}
            disabled={!teamId}
            onChange={(event) => setRole(event.target.value as TeamRole)}
          >
            <option value="student">תלמיד/ה</option>
            <option value="mentor">מנטור/ית</option>
          </select>
        </label>
        <button
          type="submit"
          className="button button--primary"
          disabled={busy || !changed}
        >
          שמירת שיוך
        </button>
      </form>
      {user.assignment?.role === "student" && changed && (
        <p>
          שינוי שיוך או תפקיד מבטל את השיתוף הקיים בתוצאות. התלמיד יוכל לבחור
          לשתף שוב.
        </p>
      )}
      {!user.manager && (
        <div className={adminStyles.actions}>
          {confirmDisable && (
            <p role="status">השבתת החשבון תחסום התחברות וגישה לאזור הלמידה.</p>
          )}
          <button
            type="button"
            disabled={busy}
            className="button button--outline button--secondary"
            onClick={() => {
              if (user.disabled || confirmDisable) setDisabled(!user.disabled);
              else setConfirmDisable(true);
            }}
          >
            {user.disabled
              ? "הפעלה מחדש"
              : confirmDisable
                ? "אישור השבתה"
                : "השבתת חשבון"}
          </button>
          {confirmDisable && (
            <button
              type="button"
              disabled={busy}
              className="button button--secondary"
              onClick={() => setConfirmDisable(false)}
            >
              ביטול
            </button>
          )}
        </div>
      )}
    </section>
  );
}

export default function AdminPanel({
  account,
  admin,
}: {
  account: Account;
  admin: AdminService;
}) {
  const [directory, setDirectory] = useState<AdminDirectory>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [selected, setSelected] = useState("");
  const [teamName, setTeamName] = useState("");
  const [teamNumber, setTeamNumber] = useState("");
  useEffect(() => {
    let active = true;
    void admin.directory(account).then(
      (result) => {
        if (active) setDirectory(result);
      },
      (failure) => {
        if (!active) return;
        setError(
          failure instanceof Error && ["401", "403"].includes(failure.message)
            ? "הלוח זמין רק לחשבון מנהל מורשה."
            : "לא הצלחנו לטעון את לוח הניהול.",
        );
      },
    );
    return () => {
      active = false;
    };
  }, [account, admin]);

  async function save(action: (() => Promise<void>) | null, message: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action?.();
      try {
        setDirectory(await admin.directory(account));
        setNotice(message);
      } catch {
        setError(
          action
            ? "השינוי נשמר, אבל הרשימה לא רועננה."
            : "לא הצלחנו לרענן את הרשימה.",
        );
      }
    } catch (failure) {
      setError(
        failure instanceof Error && failure.message === "409"
          ? "מספר הקבוצה כבר קיים."
          : "השינוי לא הושלם. אפשר לרענן את הרשימה ולנסות שוב.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!directory)
    return error ? (
      <p role="alert">{error}</p>
    ) : (
      <p role="status">טוענים את לוח הניהול…</p>
    );
  const { teams, users } = directory;
  const term = search.trim().toLowerCase();
  const shown = users.filter(
    (user) =>
      (!filter || (user.assignment?.teamId ?? "unassigned") === filter) &&
      (!roleFilter ||
        (roleFilter === "admin"
          ? user.manager
          : user.assignment?.role === roleFilter)) &&
      `${user.name} ${user.email} ${user.uid}`.toLowerCase().includes(term),
  );
  const current = users.find((user) => user.uid === selected);
  return (
    <>
      <div className={styles.metrics}>
        <Metric label="חשבונות רשומים" value={users.length} icon="people" />
        <Metric label="קבוצות" value={teams.length} icon="chart" />
        <Metric
          label="ללא שיוך"
          value={users.filter((user) => !user.assignment).length}
          icon="check"
        />
      </div>
      <section className={styles.card}>
        <h2>הוספת קבוצה</h2>
        <form
          className={adminStyles.controls}
          onSubmit={(event) => {
            event.preventDefault();
            if (busy || !teamName.trim()) return;
            void save(async () => {
              await admin.createTeam(
                account,
                teamName.trim(),
                Number(teamNumber),
              );
              setTeamName("");
              setTeamNumber("");
            }, "הקבוצה נוספה.");
          }}
        >
          <label>
            שם הקבוצה
            <input
              required
              maxLength={100}
              value={teamName}
              onChange={(event) => setTeamName(event.target.value)}
            />
          </label>
          <label>
            מספר הקבוצה
            <input
              required
              type="number"
              min={1}
              max={999999}
              step={1}
              dir="ltr"
              value={teamNumber}
              onChange={(event) => setTeamNumber(event.target.value)}
            />
          </label>
          <button
            type="submit"
            className="button button--primary"
            disabled={busy}
          >
            הוספת קבוצה
          </button>
        </form>
      </section>
      <section className={styles.section}>
        <h2>נרשמים</h2>
        <div className={adminStyles.controls}>
          <label>
            חיפוש חשבון
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label>
            סינון לפי קבוצה
            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="">כל הקבוצות</option>
              <option value="unassigned">ללא שיוך</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.teamName} · {team.teamNumber}
                </option>
              ))}
            </select>
          </label>
          <label>
            סינון לפי תפקיד
            <select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
            >
              <option value="">כל התפקידים</option>
              <option value="student">תלמיד/ה</option>
              <option value="mentor">מנטור/ית</option>
              <option value="admin">מנהל/ת אתר</option>
            </select>
          </label>
          <button
            type="button"
            className="button button--secondary"
            disabled={busy}
            onClick={() => void save(null, "הרשימה עודכנה.")}
          >
            רענון הרשימה
          </button>
        </div>
        <DataTable
          label="חשבונות EagleDocs"
          headings={["חשבון", "קבוצה ותפקיד", "כניסה אחרונה", "מצב", "פעולות"]}
        >
          {shown.map((user) => {
            const team = teams.find(
              (item) => item.id === user.assignment?.teamId,
            );
            return (
              <tr key={user.uid}>
                <td>
                  <strong>
                    <bdi>{user.name}</bdi>
                  </strong>
                  {user.email && (
                    <>
                      <br />
                      <bdi>{user.email}</bdi>
                    </>
                  )}
                </td>
                <td>
                  {team && user.assignment ? (
                    <>
                      {team.teamName} · <bdi>{team.teamNumber}</bdi>
                      <br />
                      {roleLabel[user.assignment.role]}
                    </>
                  ) : (
                    "ללא שיוך"
                  )}
                  {user.manager && (
                    <>
                      <br />
                      מנהל/ת אתר
                    </>
                  )}
                </td>
                <td>
                  {user.lastSignIn &&
                  Number.isFinite(Date.parse(user.lastSignIn))
                    ? dateFormat.format(new Date(user.lastSignIn))
                    : "—"}
                </td>
                <td>
                  <Status tone={user.disabled ? "attention" : "positive"}>
                    {user.disabled ? "מושבת" : "פעיל"}
                  </Status>
                </td>
                <td>
                  <button
                    className="button button--secondary button--sm"
                    type="button"
                    disabled={busy}
                    aria-label={`עריכת ${user.name}`}
                    aria-expanded={selected === user.uid}
                    onClick={() =>
                      setSelected(selected === user.uid ? "" : user.uid)
                    }
                  >
                    {selected === user.uid ? "סגירה" : "עריכה"}
                  </button>
                </td>
              </tr>
            );
          })}
        </DataTable>
        {!shown.length && <p>אין חשבונות שמתאימים לחיפוש.</p>}
      </section>
      {current && (
        <AccountEditor
          key={JSON.stringify([
            current.uid,
            current.assignment,
            current.disabled,
          ])}
          user={current}
          teams={teams}
          busy={busy}
          assign={(assignment) =>
            void save(
              () => admin.assign(account, current.uid, assignment),
              "השיוך נשמר.",
            )
          }
          setDisabled={(disabled) =>
            void save(
              () => admin.setDisabled(account, current.uid, disabled),
              disabled ? "החשבון הושבת." : "החשבון הופעל מחדש.",
            )
          }
        />
      )}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
