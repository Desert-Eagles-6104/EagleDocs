/* global process */
import React, { lazy, Suspense } from "react";
import Layout from "@theme/Layout";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Dashboard from "../../learning/ui/Dashboard";
import { DashboardHeading } from "../../learning/ui/DashboardVisuals";
import styles from "../../learning/ui/dashboard.module.css";

const PetPreview =
  process.env.NODE_ENV === "development"
    ? lazy(() => import("../../learning/ui/PetPreview"))
    : null;

export default function LearningPage() {
  const { siteConfig } = useDocusaurusContext();
  return (
    <Layout title="תרגול ולמידה" description="שאלוני שיעור, תרגול וחזרה אישית">
      <main className={styles.page}>
        <div className={styles.shell}>
          <DashboardHeading title="תרגול ולמידה" icon="book" />
          <Dashboard />
          {PetPreview && siteConfig.customFields?.learningPreview === true && (
            <Suspense fallback={null}>
              <PetPreview />
            </Suspense>
          )}
        </div>
      </main>
    </Layout>
  );
}
