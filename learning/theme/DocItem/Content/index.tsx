/* global process, URLSearchParams */
import React from "react";
import { useLocation } from "@docusaurus/router";
import Content from "@theme-init/DocItem/Content";
import type { Props } from "@theme/DocItem/Content";
import { useDoc } from "@docusaurus/plugin-content-docs/client";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import { useCatalog } from "@site/src/learning/catalog";
import {
  growthStages,
  pets,
  type VisiblePet,
} from "@site/src/learning/rewards";
import LessonPet from "@site/src/learning/ui/LessonPet";
import LessonQuiz from "@site/src/learning/ui/LessonQuiz";

function readPreview(search: string) {
  const params = new URLSearchParams(search);
  const pet = params.get("petPreview");
  const level = Number(params.get("petLevel"));
  if (
    !pet ||
    pet === "hidden" ||
    !Object.hasOwn(pets, pet) ||
    !Number.isInteger(level) ||
    level < 1 ||
    level > growthStages.length
  ) {
    return null;
  }
  return { pet: pet as VisiblePet, level };
}

export default function ContentWithCheckpoint(props: Props) {
  const { metadata } = useDoc();
  const { search } = useLocation();
  const { siteConfig } = useDocusaurusContext();
  const { lessons } = useCatalog();
  const lesson = lessons.find(
    ({ url, questions }) => url === metadata.permalink && questions.length > 0,
  );
  const showPet =
    metadata.source.startsWith("@site/docs/training/") &&
    (metadata.frontMatter.learning_kind ?? "lesson") === "lesson";
  const preview =
    process.env.NODE_ENV === "development" &&
    siteConfig.customFields?.learningPreview === true &&
    showPet
      ? readPreview(search)
      : null;
  const showAccountPet = showPet && !preview;
  return (
    <>
      <Content {...props} />
      {preview && (
        <LessonPet
          key={`${preview.pet}-${preview.level}`}
          pet={preview.pet}
          roam={false}
          previewLevel={preview.level}
        />
      )}
      {(showAccountPet || lesson) && (
        <LessonQuiz
          key={metadata.id}
          lesson={lesson}
          showPet={showAccountPet}
        />
      )}
    </>
  );
}
