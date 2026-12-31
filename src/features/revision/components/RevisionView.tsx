"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LOCALE } from "@/components/shared";
import type { Module } from "@/features/hub/grades";
import { c, card, newId, Note, Page, useStored } from "@/features/hub/kit";
import { dayDiff, iso, parseISO } from "@/lib/demo";
import type { HubState } from "@/lib/storage";
import type { Lang } from "@/lib/types";
import { useAlone } from "../alone";
import { isExamOf, withExams, type ModuleDraft } from "../exams";
import { toIcs } from "../ics";
import { bareTitle, sameName } from "../names";
import { byTime, duringOwnExam, isComing, isOver, makePlan, nextExam, type Session, type Status } from "../planning";
import { accept, planModules, revisionOf, withExam, type Revision } from "../state";
import { weekOf } from "../freetime";
import { inputsKey, setup, weighed } from "../steps";
import { assignNotions } from "../study";
import { A, K, T } from "../texts";
import { addExams, type ExamRow } from "../timetable";
import { Agenda } from "./Agenda";
import { Chat, History } from "./Chat";
import { Exams, type Quick } from "./Exams";
import { Library } from "./Library";
import { ModuleStudy } from "./ModuleStudy";
import { BoostCard, Hero, Tabs, type Tab } from "./Night";
import { ProgressView } from "./Progress";
import { fill } from "./TutorParts";
import { useDocs } from "./useDocs";
import { useFolders } from "./useFolders";
import { useTutor, type StudyModule } from "./useTutor";

/** The hour matters here: a session is "over" while the page is open. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(id); }, []);
  return now;
}

/** "Mes révisions": the assistant first, and around it the calendar, the exams, the courses and the progress, all open at any time. `notice`: something to say above, on /revision. */
export function RevisionView({ lang, hub, setHub, notice }: { lang: Lang; hub: HubState; setHub: (p: Partial<HubState>) => void; notice?: React.ReactNode }) {
  const now = useNow(), alone = useAlone();
  const [modules, storeModules] = useStored<Module[]>("grades", []);
  const [tab, setTab] = useState<Tab>("chat");
  const [said, setSaid] = useState("");
  const r = revisionOf(hub);

  /** For a change that comes a minute later, when files are read: made on what the data is by then, not on what it was. */
  const live = useRef({ r, modules });
  useEffect(() => { live.current = { r, modules }; });
  const change = (f: (r: Revision) => Revision) => { live.current.r = f(live.current.r); setHub({ revision: live.current.r }); };
  const save = (p: Partial<Revision>) => change((r) => ({ ...r, ...p }));
  const setModules = (list: Module[]) => { live.current.modules = list; storeModules(list); };

  const today = iso(now);
  const list = planModules(hub, modules), planned = weighed(list);
  const week = weekOf(r);
  const names = new Map(modules.map((m) => [m.id, m.name]));
  const known = (s: Session) => names.has(s.moduleId);
  const toCome = list.filter((m) => m.date && m.date > today);
  const coming = r.sessions.filter((s) => isComing(s, now) && known(s)).sort(byTime);
  const waiting = r.sessions.filter((s) => s.status === "planned" && isOver(s, now) && known(s)).sort(byTime);
  const behind = r.sessions.filter((s) => !isComing(s, now));
  const rules = { slots: week, days: r.days, length: r.length, perDay: r.perDay };
  const ready = setup(list, r.levels, week.length > 0 || Object.values(r.days).some((d) => d.length));
  const canPlan = ready.canPlan && toCome.length > 0;
  const key = inputsKey(planned, rules);

  const inDays = (date: string) => new Intl.RelativeTimeFormat(LOCALE[lang], { numeric: "auto" }).format(dayDiff(parseISO(date), now), "day");
  function examLabel(date: string) { const n = dayDiff(parseISO(date), now); return n === 0 ? T.examToday[lang] : n === 1 ? T.examTomorrow[lang] : fill(T.examIn[lang], { n }); }

  /* ── The module being worked on, shared by the assistant, the folders and the progress ── */
  // A module whose exam is over stays last when it was worked on: its lessons and its sheet serve again for a resit.
  const study: StudyModule[] = list.filter((m) => !m.date || m.date >= today || r.courses[m.id]).map((m) => {
    const next = nextExam(m, today), past = !!next && next < today, date = past ? undefined : next;
    return { id: m.id, name: names.get(m.id) ?? "", exam: date ? examLabel(date) : undefined, date, past, soon: !!date && dayDiff(parseISO(date), now) <= 1 };
  }).sort((a, b) => Number(a.past) - Number(b.past) || (a.date ?? "9").localeCompare(b.date ?? "9"));
  const [picked, setPicked] = useState<string>();
  const ofToday = coming.find((s) => s.date === today)?.moduleId;
  const current = picked === "" ? "" : (study.find((m) => m.id === picked) ?? study.find((m) => m.id === ofToday) ?? study.find((m) => r.courses[m.id] && !m.past) ?? study[0])?.id ?? "";

  const store = useDocs();
  const folders = useFolders({ lang, read: () => live.current.r, change, store });
  const tutor = useTutor({
    lang, read: () => live.current.r, change, moduleId: current,
    nameOf: (id) => live.current.modules.find((m) => m.id === id)?.name ?? "", dateOf: (id) => study.find((m) => m.id === id)?.date, soonOf: (id) => !!study.find((m) => m.id === id)?.soon,
  });
  const go = (t: Tab) => { setTab(t); setSaid(""); window.scrollTo({ top: 0 }); };

  /** Files dropped anywhere: into the module on the screen, or a new one named after the documents. */
  const addFiles = async (files: File[]) => {
    const fresh = !current, id = current || newId();
    const free = (name: string) => { let n = name; for (let i = 2; live.current.modules.some((m) => m.id !== id && sameName(m.name) === sameName(n)); i++) n = `${name} ${i}`; return n; };
    const first = !live.current.r.courses[id];
    if (!(await folders.add(id, files))) return;
    if (fresh) {
      setModules([...live.current.modules, { id, name: free(files[0].name.replace(/\.\w+$/, "").replace(/[_-]+/g, " ").slice(0, 60) || K.newModule[lang]), coef: 0 }]);
      setPicked(id);
    }
    const title = await folders.prepare(id);
    if (fresh && title) setModules(live.current.modules.map((m) => (m.id === id ? { ...m, name: free(bareTitle(title).slice(0, 80)) } : m)));
    // Straight to the first lesson: that is what the files were for.
    if (first && live.current.r.courses[id] && live.current.modules.some((m) => m.id === id)) await tutor.start(id);
  };

  /* ── The plan ── */
  const propose = (sessions: Session[]) => makePlan(planned, rules, sessions, now, newId).sessions.filter((s) => isComing(s, now));
  // Worked out by itself as soon as nothing is missing. It changes nothing until the student keeps it.
  const hour = now.getHours();
  const auto = useMemo(() => (canPlan && !coming.length ? propose(r.sessions.filter(known)) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the key holds everything a plan is made from; made again each hour, not each minute
    [canPlan, key, r.sessions, today, hour]);
  // A proposal made before the modules, exams or free time changed is not shown: it could forget one of them.
  const stored = r.proposalKey === key ? r.proposal : undefined;
  const proposal = (stored ?? auto)?.filter((s) => isComing(s, now) && known(s)).sort(byTime);
  const shown = proposal ?? coming;
  const lost = (canPlan && proposal ? toCome.filter((m) => !proposal.some((s) => s.moduleId === m.id)) : []).map((m) => names.get(m.id) ?? "");
  const { bySession, leftOut } = assignNotions(shown, r.notions.filter((n) => names.has(n.moduleId) && r.mastery[n.id]?.state !== "mastered"));

  const redo = (sessions = r.sessions) => { if (canPlan) save({ sessions, proposal: propose(sessions.filter(known)), proposalKey: key }); };
  const keep = () => { change((x) => ({ ...accept({ ...x, proposal: proposal }, now), planKey: key })); setSaid(T.accepted[lang]); };
  const mark = (id: string, status: Status) => {
    const sessions = r.sessions.map((s) => (s.id === id ? { ...s, status } : s));
    // Time to find again: a new plan is proposed, never applied on its own.
    if (status === "missed" && canPlan) { redo(sessions); setSaid(T.missedAgain[lang]); } else { save({ sessions }); setSaid(T.noted[lang]); }
  };
  const download = () => {
    const file = toIcs(coming.map((session) => ({ session, title: `${T.session[lang]} : ${names.get(session.moduleId)}` })), now);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
    a.download = "my-rafiqi-revisions.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  /* ── The modules ── */
  const removeModule = (id: string) => {
    setModules(modules.filter((m) => m.id !== id));
    store.remove((d) => d.moduleId === id);
    tutor.remove((x) => x.moduleId === id);
    const without = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== id));
    setHub({ events: hub.events.filter((e) => !isExamOf(e, id)) });
    change((r) => ({
      ...r, sessions: r.sessions.filter((s) => s.moduleId !== id), proposal: r.proposal?.filter((s) => s.moduleId !== id),
      notions: r.notions.filter((n) => n.moduleId !== id), cards: r.cards.filter((x) => x.moduleId !== id),
      mastery: Object.fromEntries(Object.entries(r.mastery).filter(([k]) => !r.courses[id]?.notions.some((n) => n.id === k))),
      sheets: without(r.sheets), courses: without(r.courses), levels: without(r.levels), unknown: without(r.unknown),
    }));
  };
  /** A new module, or the changes to one. */
  const saveModule = (d: ModuleDraft, known?: string) => {
    const id = known ?? newId(), name = d.name.trim();
    setModules(known ? modules.map((m) => (m.id === id ? { ...m, name, coef: d.coef } : m)) : [...modules, { id, name, coef: d.coef }]);
    setHub({ events: withExams(hub.events, { id, name }, d.parts) });
    change((r) => ({ ...r, levels: d.level ? { ...r.levels, [id]: d.level } : r.levels, unknown: { ...r.unknown, [id]: { date: d.unsureDate, coef: d.unknownCoef && !d.coef } } }));
  };
  const quick = (ids: string[], q: Quick) => {
    const on = new Set(ids);
    if (q.coef !== undefined) setModules(modules.map((m) => (on.has(m.id) ? { ...m, coef: q.coef! } : m)));
    if (q.date) setHub({ events: modules.filter((m) => on.has(m.id)).reduce((e, m) => withExam(e, m, q.date!, ""), hub.events) });
    change((r) => ({
      ...r, levels: q.level ? { ...r.levels, ...Object.fromEntries(ids.map((id) => [id, q.level!])) } : r.levels,
      unknown: { ...r.unknown, ...Object.fromEntries(ids.map((id) => [id, { ...r.unknown[id], ...(q.unknownCoef !== undefined && { coef: q.unknownCoef }), ...(q.date ? { date: false } : q.unknownDate !== undefined && { date: q.unknownDate }) }])) },
    }));
  };
  const importExams = (rows: ExamRow[]) => {
    const next = addExams(modules, hub.events, rows, newId);
    setModules(next.modules);
    setHub({ events: next.events });
    // A date read from the file is no longer one to wait for.
    const dated = new Set(planModules({ ...hub, events: next.events }, next.modules).filter((m) => m.date).map((m) => m.id));
    change((r) => ({ ...r, unknown: Object.fromEntries(Object.entries(r.unknown).map(([k, u]) => [k, dated.has(k) ? { ...u, date: false } : u])) }));
    setSaid(fill(K.added[lang], { n: rows.length }));
  };

  // No explanation during the student's own exam.
  const examNow = duringOwnExam(list, now);
  const nearest = toCome.map((m) => ({ name: names.get(m.id) ?? "", date: nextExam(m, today)! })).sort((a, b) => a.date.localeCompare(b.date))[0];

  const body = (
    <>
      {notice}
      <p role="status" className={said ? "rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-semibold" : "sr-only"}>{said}</p>
      {tab === "chat" && (
        <Chat lang={lang} r={r} tutor={tutor} modules={study} moduleId={current} onModule={setPicked} onFiles={(f) => void addFiles(f)} reading={folders.busy[current]} folderNote={folders.notes[current]} examNow={examNow} tight={!!notice || !!said} onProgress={() => go("progress")} />
      )}
      {tab === "agenda" && (
        <Agenda lang={lang} now={now} list={list} names={names} r={{ ...r, slots: week }} setup={ready} sessions={shown} proposed={!!proposal} changed={coming.length > 0 && !!r.planKey && r.planKey !== key && canPlan}
          without={lost} leftOut={shown.length ? leftOut.map((n) => n.name) : []} notions={bySession} waiting={waiting} save={save}
          onSessions={(s) => (proposal ? save({ proposal: s, proposalKey: key }) : save({ sessions: [...behind, ...s] }))}
          onKeep={keep} onDrop={stored && coming.length ? () => { save({ proposal: undefined }); setSaid(T.dropped[lang]); } : undefined} onRedo={() => redo()} onDownload={download} onMark={mark} onGo={go} />
      )}
      {/* Kept in the page: looking elsewhere does not lose a module being typed. */}
      <div hidden={tab !== "exams"} className="space-y-5">
        <Exams lang={lang} now={now} modules={modules} list={list} events={hub.events} r={r} missing={new Map(ready.modules.map((m) => [m.id, m.missing]))}
          onSave={saveModule} onQuick={quick} onRemove={removeModule} onImport={importExams} onAgenda={() => go("agenda")}
          study={(m) => <ModuleStudy lang={lang} moduleId={m.id} name={m.name} r={r} save={save} />} />
      </div>
      {tab === "courses" && <Library lang={lang} r={r} change={change} store={store} folders={folders} modules={study} current={current} onCurrent={setPicked} onFiles={(f) => void addFiles(f)} onStudy={() => go("chat")} />}
      {tab === "progress" && <ProgressView lang={lang} r={r} modules={study} current={current} onCurrent={setPicked} onChat={() => go("chat")} onStudy={(n) => { go("chat"); void tutor.study(current, n); }} onSummary={() => { go("chat"); void tutor.summarise(current); }} />}

      {alone && tab !== "chat" && <Note>{A.help[lang]} {(["14", "17"] as const).map((n, i) => <span key={n}>{i > 0 && " · "}<a href={`tel:${n}`} className="inline-flex min-h-11 items-center gap-1 font-semibold text-brand-700 underline underline-offset-4"><bdi>{n}</bdi> ({A.calls[n][lang]})</a></span>)}</Note>}
      {!alone && <Note>{T.pressure[lang]} <a href="#aide" className="font-semibold text-brand-700 underline underline-offset-4">{c(lang, "help")}</a></Note>}
    </>
  );
  const tabs = <Tabs lang={lang} tab={tab} onGo={go} next={nearest && { name: nearest.name, when: inDays(nearest.date) }} marks={{ exams: ready.modules.length, agenda: waiting.length }} />;
  if (!alone) return <Page lang={lang} title={T.title[lang]} sub={T.sub[lang]}><div className="overflow-clip rounded-3xl">{tabs}</div>{body}</Page>;

  // On a phone the lesson takes the whole screen, down to its writing box: nothing else scrolls (Alone.tsx, "data-lesson").
  const lesson = tab === "chat" ? "max-sm:flex max-sm:min-h-0 max-sm:flex-1 max-sm:flex-col" : "";
  return (
    <>
      {tab === "chat" && !modules.length && !tutor.chats.length ? <div className="max-sm:sr-only"><Hero lang={lang} /></div> : <h1 className="sr-only">{K.tab[tab][lang]}</h1>}
      {tabs}
      <div className={`mx-auto w-full max-w-6xl gap-6 sm:px-4 sm:py-5 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] ${lesson || "px-2 py-3"}`}>
        <div className={`min-w-0 ${lesson ? `sm:space-y-4 ${lesson}` : "space-y-4"}`}>{body}</div>
        <aside className={`mt-5 space-y-5 lg:mt-0 ${lesson && "max-sm:hidden"}`}>
          {tab === "chat" && <section className={`${card} hidden max-h-96 overflow-y-auto lg:block`}><History lang={lang} tutor={tutor} modules={study} onOpen={(x) => { setPicked(x.moduleId); tutor.open(x); }} /></section>}
          <BoostCard lang={lang} now={now} value={r.boost ?? {}} onChange={(boost) => save({ boost })} />
        </aside>
      </div>
    </>
  );
}
