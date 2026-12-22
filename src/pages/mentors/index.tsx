import React from "react";
import Layout from "@theme/Layout";
import Mentors from "../../learning/ui/Mentors";
import { DashboardHeading } from "../../learning/ui/DashboardVisuals";
import styles from "../../learning/ui/dashboard.module.css";

export default function MentorsPage() {
  return (
    <Layout title="לוח מנטורים" description="דוח למידה צוותי למנטורים מורשים">
      <main className={styles.page}>
        <div className={styles.shell}>
          <DashboardHeading title="לוח מנטורים" icon="people" />
          <Mentors />
        </div>
      </main>
    </Layout>
  );
}
