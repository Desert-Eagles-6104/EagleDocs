/* global document, Element, HTMLElement, MutationObserver */
import React, { useEffect, type ReactNode } from "react";

const doc = ".theme-doc-markdown";
const rtlText = `${doc} :is(h1, h2, h3, h4, h5, h6, p, li)`;

function fixDirection(element: Element) {
  if (element instanceof HTMLElement) {
    element.removeAttribute("dir");
    element.style.removeProperty("text-align");
  }
}

export default function Root({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.querySelectorAll(rtlText).forEach(fixDirection);

    const observer = new MutationObserver((mutations) => {
      for (const { addedNodes } of mutations) {
        addedNodes.forEach((node) => {
          if (!(node instanceof Element)) return;
          if (node.matches(rtlText)) fixDirection(node);
          node.querySelectorAll(rtlText).forEach(fixDirection);
        });
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => observer.disconnect();
  }, []);

  return <>{children}</>;
}
