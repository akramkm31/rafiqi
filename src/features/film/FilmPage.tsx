"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { Lang } from "@/lib/types";
import { storeOf, type Links } from "./bridge";
import { css, run } from "./engine";

/** What a page of the design knows about the person and the dashboard. */
export interface App {
  /** The app's own component is shown under the film and the title. */
  slot: boolean;
  /** A title in place of the one of the design. */
  title?: string;
  menu: "student" | "visitor" | "none";
  who?: string;
  number?: string;
  foreign: boolean;
  unread: number;
  /** Where the back button leads when nothing was opened before. */
  back: string;
}

interface Props extends App {
  /** A page of the design (film/engine), and what comes after it in the address. */
  page: string;
  param?: string;
  /** A page inside a page: a short film, without the big title. */
  sub?: boolean;
  lang: Lang;
  setLang: (l: Lang) => void;
  links: Links;
  openSafe: () => void;
  oneLang?: boolean;
  children?: React.ReactNode;
}

let sheet: CSSStyleSheet | undefined;
function dress(root: ShadowRoot) {
  if (!("adoptedStyleSheets" in root) || !("replaceSync" in CSSStyleSheet.prototype)) {
    const style = document.createElement("style");
    style.textContent = css;
    return void root.prepend(style);
  }
  if (!sheet) { sheet = new CSSStyleSheet(); sheet.replaceSync(css); }
  root.adoptedStyleSheets = [sheet];
}

/** Pages opened since the app was: the back button of the page can then use the browser's own history. */
let opened = 0;
if (typeof window !== "undefined") window.addEventListener("hashchange", () => { opened++; });

/**
 * One page of the approved design. It lives in a shadow root, so its styles and those of the app never mix; what is
 * passed as children is shown inside it and keeps the app's own styles and behaviour.
 */
export function FilmPage({ page, param = "", sub = false, lang, setLang, links, openSafe, children, slot, title, menu, who, number, foreign, unread, back, oneLang }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [turn, setTurn] = useState(0);
  const now = useRef({ links, setLang, openSafe, unread });
  useLayoutEffect(() => { now.current = { links, setLang, openSafe, unread }; });
  // Only these pages say who is there: the others are not drawn again when the name arrives.
  const named = page === "home" || page === "moi" || page === "ask" ? who : undefined;
  const known = page === "moi" ? number : undefined;

  useLayoutEffect(() => {
    const el = host.current!;
    const root = el.shadowRoot ?? el.attachShadow({ mode: "open" });
    root.innerHTML = '<x-html><x-body class="f"><div id="app"></div></x-body></x-html>';
    dress(root);
    const html = root.querySelector<HTMLElement>("x-html")!, body = root.querySelector<HTMLElement>("x-body")!;
    body.classList.toggle("inner", sub);

    const doc = {
      documentElement: html, body, fonts: document.fonts,
      querySelector: (s: string) => root.querySelector(s),
      querySelectorAll: (s: string) => root.querySelectorAll(s),
      createElement: (s: string) => document.createElement(s),
      ...("startViewTransition" in document && { startViewTransition: (fn: () => void) => document.startViewTransition(fn) }),
    };
    const search = `?p=${page}&l=${lang}${param ? `&${param}` : ""}`;
    const place = {
      search,
      get href() { return `${window.location.origin}/page${search}`; },
      set href(to: string) { window.location.href = to; },
      // The design opens a page again to change the language, or after a setting that stops the films.
      replace: (to: URL | string) => { const l = new URL(to).searchParams.get("l"); if (l) now.current.setLang(l as Lang); },
      reload: () => setTurn((n) => n + 1),
    };
    const timers: number[] = [];
    const every = (fn: () => void, ms: number) => { const t = window.setInterval(fn, ms); timers.push(t); return t; };
    // The page reads back at once what it has just written, before the dashboard is drawn again.
    const links = (): Links => {
      const l = now.current.links;
      const also = <K extends "dash" | "hub" | "prefs">(k: K, set: (p: Partial<Links[K]>) => void) => (p: Partial<Links[K]>) => {
        now.current.links = { ...now.current.links, [k]: { ...now.current.links[k], ...p } };
        set(p);
      };
      return { ...l, setDash: also("dash", l.setDash), setHub: also("hub", l.setHub), setPrefs: also("prefs", l.setPrefs), setSpace: (space) => { now.current.links = { ...now.current.links, space }; l.setSpace?.(space); }, setLook: (look) => { now.current.links = { ...now.current.links, look }; l.setLook(look); } };
    };
    const store = storeOf(links);
    try {
      run({ slot, title, menu, who: named, number: known, foreign, unread: now.current.unread, back }, doc, place, store, store, every);
    } catch (e) {
      console.error(`film: the page ${page} could not be drawn`, e);
    }

    const click = (e: Event) => {
      const a = (e.composedPath() as Element[]).find((x): x is HTMLAnchorElement => x instanceof HTMLAnchorElement);
      const to = a?.getAttribute("href");
      if (!a || !to) return;
      if (/^[#/](?!\/)/.test(to)) a.removeAttribute("target"); // our own pages stay in this tab
      if (to === "#safe") { e.preventDefault(); now.current.openSafe(); }
      else if (a.dataset.back !== undefined && opened > 0) { e.preventDefault(); window.history.back(); }
    };
    root.addEventListener("click", click);

    const h1 = root.querySelector<HTMLElement>(sub ? "nothing" : "h1");
    h1?.setAttribute("tabindex", "-1");
    h1?.focus({ preventScroll: true });
    return () => {
      root.removeEventListener("click", click);
      timers.forEach((t) => window.clearInterval(t));
      // A film left behind would go on loading, and keep the next one waiting.
      root.querySelectorAll("video").forEach((v) => { v.removeAttribute("src"); v.load(); });
      window.onpopstate = null;
      window.speechSynthesis?.cancel();
    };
  }, [page, param, sub, lang, slot, title, menu, named, known, foreign, back, turn]);

  return <div ref={host} data-film={page} data-one-lang={oneLang || undefined}><div className={`film-body ${slot && !sub ? "film-root" : ""}`}>{children}</div></div>;
}
