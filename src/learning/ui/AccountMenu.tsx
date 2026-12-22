/* global document, window, process, HTMLButtonElement, HTMLDivElement, KeyboardEvent, Node, PointerEvent */
import React, {
  lazy,
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import ErrorBoundary from "@docusaurus/ErrorBoundary";
import { useLocation } from "@docusaurus/router";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import type { FirebaseConfig } from "../account";
import styles from "./account-menu.module.css";

const AccountScope = lazy(async () => ({
  default: (await import("./AccountScope")).AccountScope,
}));

const loadPreviewAccount =
  process.env.NODE_ENV === "development"
    ? () => import("../previewAccount")
    : undefined;

function useAccountPhoto() {
  const { siteConfig } = useDocusaurusContext();
  const preview = siteConfig.customFields?.learningPreview === true;
  const config = siteConfig.customFields?.firebase as FirebaseConfig | null;
  const [photo, setPhoto] = useState<string>();

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    async function observe() {
      if (
        loadPreviewAccount &&
        preview &&
        window.location.hostname === "127.0.0.1"
      ) {
        const { getPreviewAccount, subscribePreviewAccount } =
          await loadPreviewAccount();
        if (!active) return;
        const refresh = () => setPhoto(getPreviewAccount()?.photoUrl);
        unsubscribe = subscribePreviewAccount(refresh);
        refresh();
      } else if (config) {
        const { connectAuth } = await import("../firebaseAuth");
        if (!active) return;
        unsubscribe = connectAuth(config).observe((account) =>
          setPhoto(account?.photoUrl),
        );
      }
    }
    void observe().catch(() => {
      if (active) setPhoto(undefined);
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [config, preview]);
  return photo;
}

function AccountIcon({ photo }: { photo?: string }) {
  const [image, setImage] = useState<"loading" | "ready" | "failed">("loading");
  return (
    <span className={styles.icon} aria-hidden="true">
      {image !== "ready" && (
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
        >
          <circle cx="12" cy="12" r="9.25" />
          <circle cx="12" cy="9" r="2.6" />
          <path d="M6.6 18a5.4 5.4 0 0 1 10.8 0" />
        </svg>
      )}
      {photo && image !== "failed" && (
        <img
          className={styles.avatar}
          data-ready={image === "ready"}
          src={photo}
          alt=""
          width={30}
          height={30}
          referrerPolicy="no-referrer"
          onLoad={() => setImage("ready")}
          onError={() => setImage("failed")}
        />
      )}
    </span>
  );
}

function NavbarAccountMenu() {
  const [open, setOpen] = useState(false);
  const photo = useAccountPhoto();
  const id = useId();
  const container = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={container} className={styles.account}>
      <button
        ref={toggle}
        className={styles.toggle}
        type="button"
        aria-label="תפריט חשבון"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <AccountIcon key={photo ?? "guest"} photo={photo} />
      </button>
      {open && (
        <div id={id} className={styles.popup}>
          <ErrorBoundary
            fallback={() => (
              <p role="alert">
                תפריט החשבון לא נטען. אפשר לנסות שוב לאחר רענון הדף.
              </p>
            )}
          >
            <Suspense fallback={<p role="status">טוענים פרטי חשבון…</p>}>
              <AccountScope showAccount />
            </Suspense>
          </ErrorBoundary>
        </div>
      )}
    </div>
  );
}

export default function AccountMenu({ mobile }: { mobile?: boolean }) {
  // The same control stays visible in the top bar when the sidebar is collapsed.
  return mobile ? null : <NavbarAccountMenu />;
}
