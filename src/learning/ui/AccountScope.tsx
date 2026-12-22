/* global window, process */
import React, {
  lazy,
  Suspense,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import BrowserOnly from "@docusaurus/BrowserOnly";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import type {
  Account,
  FirebaseConfig,
  LearningDataService,
  LearningService,
} from "../account";
import { transitionAccount, type AccountState } from "../accountState";
import { AccountCard } from "./AccountCard";

export interface SignedIn {
  account: Account;
  service: LearningDataService;
}

export interface ScopeProps {
  children?: (session: SignedIn | null) => ReactNode;
  showAccount?: boolean;
}

const PreviewScope =
  process.env.NODE_ENV === "development"
    ? lazy(() => import("./PreviewScope"))
    : null;

export function AccountScope(props: ScopeProps) {
  const { siteConfig } = useDocusaurusContext();
  if (PreviewScope && siteConfig.customFields?.learningPreview === true) {
    const fallback = props.children?.(null) ?? null;
    return (
      <BrowserOnly fallback={fallback}>
        {() =>
          window.location.hostname === "127.0.0.1" ? (
            <Suspense fallback={fallback}>
              <PreviewScope {...props} />
            </Suspense>
          ) : (
            <FirebaseAccountScope {...props} />
          )
        }
      </BrowserOnly>
    );
  }
  return <FirebaseAccountScope {...props} />;
}

function FirebaseAccountScope({ children, showAccount }: ScopeProps) {
  const config = useDocusaurusContext().siteConfig.customFields
    ?.firebase as FirebaseConfig | null;
  const [service, setService] = useState<LearningService | null>(null);
  const [{ account, generation }, setAccount] = useState<AccountState>({
    account: null,
    generation: 0,
  });
  const [loading, setLoading] = useState(Boolean(config));
  const [connectionError, setConnectionError] = useState(false);
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    if (!config) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;
    void import("../firebase")
      .then(({ connect }) => {
        if (!active) return;
        const connection = connect(config);
        unsubscribe = connection.observe((current) => {
          setService(connection);
          setAccount((previous) => transitionAccount(previous, current));
          setLoading(false);
        });
      })
      .catch(() => {
        if (active) {
          setConnectionError(true);
          setLoading(false);
        }
      });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [config, attempt]);

  async function changeAccount(action: "login" | "logout" | "switch") {
    if (!service) return;
    setError("");
    setBusy(true);
    try {
      if (action === "login") await service.login(remember);
      else await service.logout();
      setSwitching(action === "switch");
      setRemember(false);
    } catch {
      setError(
        action !== "login"
          ? "היציאה נכשלה. אפשר לנסות שוב."
          : "ההתחברות דרך GitHub נכשלה. בדקו שחלונות קופצים מותרים ונסו שוב.",
      );
    } finally {
      setBusy(false);
    }
  }

  const session = account && service ? { account, service } : null;
  const hasNotice =
    !config ||
    loading ||
    connectionError ||
    (switching && !account) ||
    Boolean(error);
  return (
    <>
      {showAccount && (
        <AccountCard
          session={session}
          notice={
            hasNotice && (
              <>
                {!config && <p>שמירה אישית אינה מוגדרת באתר זה.</p>}
                {loading && <p role="status">בודקים אם יש חשבון מחובר…</p>}
                {connectionError && (
                  <p role="status">החיבור לשירות הלמידה נכשל.</p>
                )}
                {switching && !account && (
                  <p role="status">
                    יצאת מ־EagleDocs. כדי לבחור חשבון אחר, החליפו חשבון ב־GitHub
                    והתחברו כאן מחדש.
                  </p>
                )}
                {error && <p role="alert">{error}</p>}
              </>
            )
          }
        >
          {connectionError && (
            <button
              type="button"
              className="button button--secondary button--sm"
              onClick={() => {
                setConnectionError(false);
                setLoading(true);
                setAttempt((value) => value + 1);
              }}
            >
              חיבור מחדש
            </button>
          )}
          {service &&
            (account ? (
              <>
                <button
                  type="button"
                  className="button button--secondary button--sm"
                  disabled={busy}
                  onClick={() => changeAccount("switch")}
                >
                  החלפת חשבון
                </button>
                <button
                  type="button"
                  className="button button--outline button--secondary button--sm"
                  disabled={busy}
                  onClick={() => changeAccount("logout")}
                >
                  יציאה
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="button button--secondary button--sm"
                  disabled={busy}
                  onClick={() => changeAccount("login")}
                >
                  התחברות עם GitHub
                </button>{" "}
                <label>
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(event) => setRemember(event.target.checked)}
                  />{" "}
                  לזכור אותי במחשב אישי
                </label>
              </>
            ))}
        </AccountCard>
      )}
      <React.Fragment key={generation}>{children?.(session)}</React.Fragment>
    </>
  );
}
