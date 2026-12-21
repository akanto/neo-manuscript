/** A link that leaves the document: a web page or an email address, written out in full. */
export const isOutsideLink = (href: string) => /^(https?:\/\/|mailto:)/i.test(href);

/**
 * Makes links to web pages in an element open in the browser. A host that opens links itself (the desktop app) gets
 * them. Without one, a framed view leaves the click to its frame, as Mirador's opens such a link in the browser, and a
 * page of its own opens a new tab. Any other link opens nothing, so the view never leaves its page.
 */
export function openLinksOutside(element: HTMLElement, openLink: ((url: string) => void) | undefined) {
  element.addEventListener("click", (event) => {
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[href]");
    if (!link || event.defaultPrevented) return;
    // As written, not as resolved: "#intro" or "chapter.md" resolve to the view's own address, which is no web page.
    const written = link.getAttribute("href") ?? "";
    // The second click of a double click opens nothing again.
    if (!isOutsideLink(written) || event.detail > 1) {
      event.preventDefault();
      return;
    }
    if (openLink) {
      event.preventDefault();
      openLink(link.href);
    } else if (window.parent === window) {
      event.preventDefault();
      window.open(link.href, "_blank", "noopener,noreferrer");
    }
  });
}
