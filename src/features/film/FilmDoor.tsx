"use client";

import { useCallback, useState } from "react";
import "@/app/film-fonts.css";
import { usePrefs } from "@/hooks/usePrefs";
import { loadDash, loadHub } from "@/lib/storage";
import type { Lang } from "@/lib/types";
import { keepLook, readLook, type Links, type Look } from "./bridge";
import { FilmPage } from "./FilmPage";

interface Props {
  /** The film shown above. */
  film: string;
  title: string;
  /** Inside the sign-up: a short film, and the step brings its own title. */
  sub?: boolean;
  lang: Lang;
  setLang: (l: Lang) => void;
  /** The accessibility settings, when the page itself reads or changes them too. */
  a11y?: Pick<Links, "prefs" | "setPrefs">;
  /** Where the back button leads. */
  back?: string;
  /** A page written in one language only: no language button. */
  oneLang?: boolean;
  children: React.ReactNode;
}

const nothing = () => {};

/** The sign-in and sign-up pages in the film design: same look as the dashboard, without its menu. Browser only. */
export function FilmDoor({ film, title, sub, lang, setLang, a11y, back = "/", oneLang, children }: Props) {
  const own = usePrefs();
  const { prefs, setPrefs } = a11y ?? own;
  const [look, setLookState] = useState<Look>(readLook);
  const setLook = useCallback((l: Look) => { keepLook(l); setLookState(l); }, []);
  // The film needs them to draw itself; nothing here changes what the student saved.
  const [dash] = useState(loadDash);
  const [hub] = useState(loadHub);
  const links: Links = { dash, setDash: nothing, hub, setHub: nothing, prefs, setPrefs, look, setLook };
  return (
    <div className="film-app film-door min-h-dvh" data-look={look}>
      <FilmPage page={film} slot sub={sub} title={title} menu="none" back={back} oneLang={oneLang} foreign={false} unread={0} lang={lang} setLang={setLang} links={links} openSafe={nothing}>
        {children}
      </FilmPage>
    </div>
  );
}

/** While the browser reads what is on this device. */
export const FilmWait = () => <div aria-busy="true" className="film-wait min-h-dvh" />;
