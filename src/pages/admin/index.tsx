import React from "react";
import Layout from "@theme/Layout";
import { AccountScope } from "../../learning/ui/AccountScope";
import AdminPanel from "../../learning/ui/AdminPanel";
import { DashboardHeading } from "../../learning/ui/DashboardVisuals";
import styles from "../../learning/ui/dashboard.module.css";

export default function AdminPage() {
  return (
    <Layout title="ניהול משתמשים" description="ניהול חשבונות וקבוצות EagleDocs">
      <main className={styles.page}>
        <div className={styles.shell}>
          <DashboardHeading title="ניהול משתמשים" icon="people" />
          <AccountScope>
            {(session) =>
              session?.service.admin ? (
                <AdminPanel
                  account={session.account}
                  admin={session.service.admin}
                />
              ) : (
                <p>
                  כדי לפתוח את הלוח, התחברו עם חשבון מנהל אתר דרך תפריט החשבון.
                </p>
              )
            }
          </AccountScope>
        </div>
      </main>
    </Layout>
  );
}
