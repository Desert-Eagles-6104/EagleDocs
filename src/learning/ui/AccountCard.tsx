import React, { useEffect, useState, type ReactNode } from "react";
import Link from "@docusaurus/Link";
import useBaseUrl from "@docusaurus/useBaseUrl";
import type { Account, LearningDataService, TeamMembership } from "../account";
import { LearningIcon } from "./DashboardVisuals";
import { JoinTeam } from "./JoinTeam";
import styles from "./account.module.css";

type Profile = TeamMembership | null | "loading" | "unavailable";

function useMembership(account?: Account, service?: LearningDataService) {
  const [profile, setProfile] = useState<Profile>("loading");
  useEffect(() => {
    if (!account || !service) return;
    let active = true;
    void service.membership(account).then(
      (value) => {
        if (active) setProfile(value);
      },
      () => {
        if (active) setProfile("unavailable");
      },
    );
    return () => {
      active = false;
    };
  }, [account, service]);
  return profile;
}

function Membership({ profile }: { profile: Profile }) {
  if (profile === "loading")
    return <span role="status">טוענים פרטי קבוצה…</span>;
  if (profile === "unavailable") return <span>פרטי הקבוצה לא זמינים כרגע</span>;
  if (!profile) return <span>חשבון אישי · ללא שיוך קבוצתי</span>;
  return (
    <>
      <span className={styles.role}>
        {profile.role === "mentor" ? "מנטור/ית" : "תלמיד/ה"}
      </span>
      <span>
        <bdi>{profile.teamName}</bdi> · קבוצה <bdi>{profile.teamNumber}</bdi>
      </span>
    </>
  );
}

type AccountCardProps = {
  session: { account: Account; service: LearningDataService } | null;
  demo?: boolean;
  children?: ReactNode;
  notice?: ReactNode;
};

export function AccountCard(props: AccountCardProps) {
  return <AccountCardContent key={props.session?.account.uid} {...props} />;
}

function AccountCardContent({
  session,
  demo,
  children,
  notice,
}: AccountCardProps) {
  const profile = useMembership(session?.account, session?.service);
  const mentorsUrl = useBaseUrl("/mentors/");
  const adminUrl = useBaseUrl("/admin/");
  const [isAdmin, setAdmin] = useState(false);
  const account = session?.account;
  const admin = session?.service.admin;
  useEffect(() => {
    if (!account || !admin) return;
    let active = true;
    void admin.allowed(account).then(
      (allowed) => {
        if (active) setAdmin(allowed);
      },
      () => {
        if (active) setAdmin(false);
      },
    );
    return () => {
      active = false;
    };
  }, [account, admin]);
  const isMentor = typeof profile === "object" && profile?.role === "mentor";
  return (
    <section className={styles.card} aria-label="חשבון למידה">
      <div className={styles.row}>
        <div className={styles.identity}>
          <span className={styles.icon}>
            <LearningIcon name="people" />
          </span>
          <div className={styles.details}>
            <strong>
              <bdi>{session?.account.name ?? "אורח"}</bdi>
            </strong>
            <div className={styles.meta}>
              {session ? (
                <Membership profile={profile} />
              ) : (
                <span>תרגול ללא חשבון</span>
              )}
              {demo && <span className={styles.role}>הדגמה מקומית</span>}
            </div>
          </div>
        </div>
        {(isMentor || isAdmin || children) && (
          <div className={styles.actions}>
            {isMentor && (
              <Link
                className="button button--secondary button--sm"
                to={mentorsUrl}
              >
                לוח מנטורים
              </Link>
            )}
            {isAdmin && (
              <Link
                className="button button--secondary button--sm"
                to={adminUrl}
              >
                ניהול משתמשים
              </Link>
            )}
            {children}
          </div>
        )}
      </div>
      {notice && <div className={styles.notice}>{notice}</div>}
      {session && profile === null && <JoinTeam {...session} />}
    </section>
  );
}
