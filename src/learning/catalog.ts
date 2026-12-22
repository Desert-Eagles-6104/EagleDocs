import { usePluginData } from "@docusaurus/useGlobalData";
import type { Lesson } from "./questions";

export function useCatalog(): { lessons: Lesson[] } {
  return usePluginData("learning-catalog") as { lessons: Lesson[] };
}
