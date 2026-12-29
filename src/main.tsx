import { Fragment, useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Inbox,
  CalendarCheck,
  Plus,
  ChevronDown,
  CircleHelp,
  Check,
  Flag,
  Layers,
  UserRound,
  Search,
  ClipboardPaste,
  FileUp,
} from "lucide-react";
import "@fontsource-variable/manrope/index.css";
import "./style.css";
import type { Table } from "./batch";
import { Capture } from "./Capture";
import { proposeNext, theirs, type Chat } from "./chat";
import {
  clearDrafts,
  draftKey,
  emptyTime,
  keepDraft,
  nextId,
  ownWhatsApp,
  record,
  type Draft,
} from "./draft";
import { Day, dayName, unclosed } from "./Day";
import { Detail } from "./Detail";
import { locate, search as find } from "./find";
import { Fix } from "./Fix";
import { blankFollow, fit, newItem, split, type FollowDraft } from "./followup";
import { Follow } from "./Follow";
import { Help, sample } from "./Help";
import { arrive, install } from "./install";
import { interpret, interpretUpdate } from "./interpret";
import {
  answer,
  clock,
  dayOf,
  duration,
  group,
  hit,
  involves,
  lastMove,
  local,
  nameOf,
  roles,
  seed,
  situation,
  situationText,
  steps,
  when,
  type Case,
  type State,
} from "./model";
import { Row } from "./Row";
import { Several } from "./Several";
import { Spaces } from "./Spaces";
import { Step, type StepName } from "./Step";
import {
  backUp,
  currentSpace,
  enter,
  keyOf,
  load,
  originOf,
  parse,
  prefer,
  preferences,
  spaceNames,
  store,
  type Space,
} from "./store";
import { ticket } from "./study";
import { Team } from "./Team";

const tabs = ["Sin respuesta", "Respondidas", "Terminadas"];
type Modal =
  | StepName
  | "new"
  | "several"
  | "answer"
  | "follow"
  | "fix"
  | "day"
  | "team"
  | "guide"
  | "spaces";
type Session = {
  id: number;
  fromList?: boolean;
  initial?: Draft;
  batch?: { drafts: Draft[]; table?: Table; note?: string };
  day?: string;
  incoming?: { text: string; files: File[] };
  chat?: Chat;
  follow?: FollowDraft;
  /** Hecho a corregir. Sin valor, los datos de la consulta. */
  index?: number;
  carry?: Pick<Draft, "channel" | "start">;
  notice?: { text: string; undo: () => void };
};
const order = [
  "responder",
  "toca",
  "espera",
  "respondida",
  "terminada",
  "unida",
];
/** Título de grupo: el día de llegada o, si ya se respondió, qué falta. */
function heading(c: Case, tab: number, today: string) {
  if (tab === 1)
    return (
      {
        toca: "Te toca a vos",
        espera: "Esperando al interesado",
      }[situation(c) as string] ?? "Sin nada pendiente"
    );
  if (tab === 2) return "";
  const day = dayOf(c.events[0]);
  return day === today ? "Hoy" : dayName(day, true);
}
function App() {
  const [space, setSpace] = useState(currentSpace);
  const [db, save] = useState<State>(() => load(space));
  const [now, setNow] = useState(clock);
  const [role, setRole] = useState(() => {
    const { role } = preferences();
    return role && roles.includes(role) ? role : roles[0];
  });
  const [mobile, setMobile] = useState(false);
  const [tab, setTab] = useState(0);
  const [focus, setFocus] = useState("");
  const [modal, setModal] = useState<Modal | null>(null);
  const [message, toast] = useState("");
  // Deshacer la última captura para corregirla, mientras nada más haya cambiado.
  const [last, setLast] = useState<{
    after: State;
    undo: () => void;
    name?: string;
  }>();
  const [offline, volatile] = useState(false);
  const [search, filter] = useState("");
  const [doubtful, review] = useState(false);
  const [session, setSession] = useState<Session>({ id: 0 });
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const t = setInterval(() => setNow(clock()), 10000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    volatile(!store(space, db));
  }, [space, db]);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(
      () => {
        toast("");
        setLast(undefined);
      },
      last ? 10000 : 4200,
    );
    return () => clearTimeout(t);
  }, [message, last]);
  useEffect(() => {
    if (modal) ref.current?.showModal();
    else {
      ref.current?.close();
      // Los chats y las capturas no quedan en memoria al cerrar.
      setSession(({ id }) => ({ id }));
    }
  }, [modal]);
  useEffect(() => {
    // Otra pestaña guardó algo: se toma en vez de pisarlo.
    const sync = (e: StorageEvent) => {
      if (e.key !== keyOf(space) || !e.newValue) return;
      try {
        save(parse(e.newValue));
      } catch {
        /* Se conserva lo que esta pestaña tiene */
      }
    };
    addEventListener("storage", sync);
    return () => removeEventListener("storage", sync);
  }, [space]);
  useEffect(() => {
    // Con la bandeja a la vista, pegar alcanza para empezar.
    const paste = (e: ClipboardEvent) => {
      const busy =
        ref.current?.open ||
        (e.target as HTMLElement).closest?.("input, textarea, select");
      if (busy || !e.clipboardData) return;
      const text = e.clipboardData.getData("text/plain");
      const files = text ? [] : [...e.clipboardData.files];
      if (!text.trim() && !files.length) return;
      e.preventDefault();
      show("new", { incoming: { text, files } });
    };
    addEventListener("paste", paste);
    return () => removeEventListener("paste", paste);
  }, []);
  useEffect(() => {
    // Pide que el teléfono no borre los registros si le falta espacio.
    void navigator.storage?.persist?.().catch(() => {});
    void arrive().then((incoming) => incoming && show("new", incoming));
  }, []);
  const mine = db.cases.filter((x) => x.owner === role);
  const known = db.cases.filter((x) => involves(x, role));
  // Un solo cuadro: busca, o lee una novedad y pide elegir la ficha.
  const query = search.trim();
  const update = query ? interpretUpdate(query, role) : undefined;
  const news = update?.draft.items.length ? update : undefined;
  const list = news
    ? locate(news, known)
    : query
      ? find(query, known)
      : mine
          .filter((x) => (doubtful ? x.doubt : group(x) === tab))
          .sort((a, b) =>
            tab || doubtful
              ? order.indexOf(situation(a)) - order.indexOf(situation(b)) ||
                lastMove(b) - lastMove(a)
              : (b.events[0].at ?? lastMove(b)) -
                (a.events[0].at ?? lastMove(a)),
          );
  // Nada se elige solo: una ficha abierta invita a cargar ahí lo que es de otra.
  const item = known.find((x) => x.id === focus);
  const missed = unclosed(db, role);
  const today = local(now).slice(0, 10);
  const dayKey = role + today;
  function show(m: Modal, next: Omit<Session, "id"> = {}) {
    setSession((s) => ({ ...next, id: s.id + 1 }));
    setModal(m);
  }
  function view(t = 0, id = "", detail = false) {
    setTab(t);
    setFocus(id);
    filter("");
    review(false);
    setMobile(detail);
    window.scrollTo(0, 0);
  }
  /** Cambia de lista sin tocar la anterior, que ya está guardada. */
  function move(next: Space) {
    enter(next);
    setSpace(next);
    save(load(next));
    setLast(undefined);
    view();
  }
  function replace(next: State, text: string) {
    clearDrafts();
    save(next);
    setLast(undefined);
    view();
    toast(text);
    setModal(null);
  }
  function publish(c: Case, msg: string, redirect = false) {
    save({ ...db, cases: [c, ...db.cases.filter((y) => y.id !== c.id)] });
    view(redirect ? 0 : group(c), redirect ? "" : c.id, !redirect);
    toast(msg);
    setLast(undefined);
    setModal(null);
  }
  function capture(draft: Draft, again: boolean, rest?: Chat) {
    const target = modal === "answer" ? item : undefined;
    const c = record(draft, role, db.cases, target);
    const after = {
      ...db,
      cases: [c, ...db.cases.filter((x) => x.id !== c.id)],
    };
    const undo = () => {
      save(db);
      toast("");
      setLast(undefined);
      if (target) view(group(target), target.id, mobile);
      else view();
      show(target ? "answer" : "new", {
        fromList: session.fromList,
        carry: session.carry,
        initial: draft,
      });
    };
    const done = answer(c);
    const wait = done && duration(c.events[0], done);
    const text =
      c.id +
      " guardada · " +
      (c.doubt
        ? "En revisión"
        : !done
          ? "Queda pendiente"
          : (wait ?? "Sin demora calculable"));
    setNow(clock());
    save(after);
    if (rest) {
      view(group(c), c.id);
      return show("new", { chat: rest, notice: { text, undo } });
    }
    if (again) {
      toast("");
      view();
      return show("new", {
        carry: { channel: draft.channel, start: emptyTime(draft.start.day) },
        notice: { text, undo },
      });
    }
    // Desde la lista se sigue en la lista, para completar varias seguidas.
    if (session.fromList) view(tab);
    else view(group(c), c.id, true);
    toast(text);
    setLast({ after, undo });
    setModal(null);
  }
  /** Guarda en un paso solo las candidatas marcadas. */
  function saveSeveral(drafts: Draft[]) {
    const { batch } = session;
    const cases = drafts.reduce(
      (all, d) => [record(d, role, all), ...all],
      db.cases,
    );
    const after = { ...db, cases };
    keepDraft(draftKey(role));
    setNow(clock());
    save(after);
    view();
    toast(
      drafts.length === 1
        ? "Guardé una consulta"
        : "Guardé " + drafts.length + " consultas",
    );
    setLast({
      after,
      undo: () => {
        save(db);
        toast("");
        setLast(undefined);
        show("several", { batch });
      },
    });
    setModal(null);
  }
  /** Elegir una ficha con una novedad escrita abre la propuesta para revisar. */
  function choose(c: Case) {
    setFocus(c.id);
    if (!news) {
      setMobile(true);
      window.scrollTo(0, 0);
      return;
    }
    const next = fit(news, c, role);
    if ("answer" in next)
      show("answer", { fromList: true, initial: next.answer });
    else show("follow", { fromList: true, follow: next.follow });
  }
  function resume(c: Case, draft: Draft, chat?: Chat) {
    keepDraft(draftKey(role));
    setFocus(c.id);
    if (chat) {
      // Volver a traer el mismo chat no agrega nada: se dice y listo.
      const next = proposeNext(chat.messages, theirs, c);
      const pending = !answer(c) && c.owner === role;
      if (
        next.reply < 0 &&
        next.maybe === undefined &&
        (pending || next.arrival < 0)
      ) {
        view(group(c), c.id, true);
        toast(
          c.id +
            (pending
              ? " sigue sin respuesta. No agregué nada"
              : " ya tenía todo lo de este chat. No agregué nada"),
        );
        setLast(undefined);
        return setModal(null);
      }
      return show(answer(c) || c.owner !== role ? "follow" : "answer", {
        chat,
      });
    }
    const item = { ...newItem(steps.wrote), time: draft.start };
    show("follow", {
      follow: { ...blankFollow(), items: [item], via: draft.channel },
    });
  }
  /** Una derivación que llegó por mensaje: conserva su llegada y su identidad. */
  function receive(c: Case) {
    const old = db.cases.find((x) => x.uid === c.uid);
    setModal(null);
    if (old) {
      view(group(old), old.id, true);
      return toast("Ya la tenías: es " + old.id);
    }
    const origin = originOf(space);
    // Un ejemplo nunca entra en otra lista, ni otra cosa en los ejemplos.
    if (c.origin !== origin && [c.origin, origin].includes("ejemplos"))
      return toast(
        c.origin === "ejemplos"
          ? "Es un ejemplo. Pasá a la lista Ejemplos para recibirlo"
          : "No es un ejemplo. Cambiá de lista para recibirlo",
      );
    const taken = db.cases.some((x) => x.id === c.id);
    const next = {
      ...c,
      id: taken ? nextId(db.cases) : c.id,
      owner: role,
      same: undefined,
    };
    save({ ...db, cases: [next, ...db.cases] });
    view(group(next), next.id, true);
    toast(next.id + " recibida. Conserva su hora de llegada");
    setLast(undefined);
  }
  async function hand(c: Case) {
    const text = ticket(
      c,
      "Consulta derivada: " +
        nameOf(c) +
        ". Llegó " +
        when(c.events[0], clock()) +
        ".",
      originOf(space),
    );
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches)
        return await navigator.share({ text });
      await navigator.clipboard.writeText(text);
      toast("Aviso copiado. Pegalo en el chat con " + c.owner);
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        window.prompt("Copiá este aviso y mandáselo a " + c.owner, text);
    }
    setLast(undefined);
  }
  function saveCase(c: Case, msg: string) {
    save({ ...db, cases: db.cases.map((x) => (x.id === c.id ? c : x)) });
    setNow(clock());
    if (session.fromList) view(c.owner === role ? group(c) : tab);
    else view(group(c), c.id, true);
    toast(msg);
    setLast(undefined);
    setModal(null);
  }
  function step(c: Case, text: string) {
    setNow(clock());
    const passed = modal === "pass";
    publish(c, text, passed);
    if (passed)
      setLast({
        after: db,
        name: "Avisarle",
        undo: () => void hand(c),
      });
  }
  const summary = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(now);
  return (
    <div className={"shell " + (mobile && item ? "details" : "")}>
      <aside>
        <div className="brand">
          <svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true">
            <path
              fill="#ADF1C9"
              d="M2 31 15 4h6l13 27h-8L18 13l-8 18zM14 31l4-9 4 9z"
            />
          </svg>
          App-Sim
        </div>
        <div className="nav">
          <small>REGISTRO</small>
          <button className="active" onClick={() => view()}>
            <Inbox />
            Consultas
          </button>
          <button onClick={() => show("day")}>
            <CalendarCheck />
            Mi jornada{db.days[dayKey] && <Check size={16} />}
          </button>
          <button onClick={() => show("team")}>
            <FileUp />
            Datos del estudio
          </button>
        </div>
        <div className="foot">
          <button onClick={() => show("spaces")}>
            <Layers />
            Cambiar de lista
          </button>
          <button onClick={() => show("guide")}>
            <CircleHelp />
            Ayuda
          </button>
        </div>
        <button
          className="compact"
          aria-label="Ayuda"
          onClick={() => show("guide")}
        >
          <CircleHelp />
        </button>
        <div className="profile">
          <UserRound />
          <b>{role}</b>
          <ChevronDown size={16} />
          <select
            aria-label="Perfil de prueba"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              prefer({ role: e.target.value });
              view();
              setLast(undefined);
              toast("Vista de " + e.target.value);
            }}
          >
            {roles.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
      </aside>
      <main>
        <header>
          <div>
            <div className="tagline">
              <span>Prototipo</span>
              <button
                className={"space " + space}
                aria-label={"Lista en uso: " + spaceNames[space]}
                onClick={() => show("spaces")}
              >
                {spaceNames[space]}
                <ChevronDown size={14} />
              </button>
              <i>{summary}</i>
            </div>
            <h1>Consultas</h1>
          </div>
          <button className="primary add" onClick={() => show("new")}>
            <Plus />
            Nueva consulta
          </button>
        </header>
        {offline && (
          <p role="alert">
            Almacenamiento no disponible. Los cambios se perderán al recargar.
          </p>
        )}
        <div className="layout">
          <section className="inbox">
            <nav>
              {tabs.map((x, i) => (
                <button
                  key={x}
                  aria-pressed={!query && !doubtful && tab === i}
                  onClick={() => view(i)}
                >
                  {x} <em>{mine.filter((y) => group(y) === i).length}</em>
                </button>
              ))}
            </nav>
            <div className="search">
              <Search />
              <input
                type="search"
                placeholder="Buscar, o contar qué pasó"
                aria-label="Buscar una consulta o contar una novedad"
                value={search}
                onChange={(e) => filter(e.target.value)}
              />
            </div>
            {!query && missed.length > 0 && (
              <button
                className="review quiet"
                onClick={() => show("day", { day: missed[0] })}
              >
                <CalendarCheck size={15} />
                Sin cierre:{" "}
                {missed
                  .slice(0, 3)
                  .map((d) => dayName(d))
                  .join(", ")}
                {missed.length > 3 && " y " + (missed.length - 3) + " más"}
              </button>
            )}
            {!query && mine.some((c) => c.doubt) && (
              <button
                className="review"
                aria-pressed={doubtful}
                onClick={() => review(!doubtful)}
              >
                <Flag size={15} />
                {doubtful
                  ? "Ver todas"
                  : mine.filter((c) => c.doubt).length + " para revisar"}
              </button>
            )}
            {news && (
              <div className="asking" role="status">
                <b>{news.draft.items.map((i) => i.step).join(" + ")}</b>
                <span>
                  {list.length
                    ? "¿De qué consulta? Elegila para revisar y guardar."
                    : "No encontré una consulta que coincida."}
                </span>
              </div>
            )}
            <div className="list">
              {list.map((c, i) => {
                const head = query || doubtful ? "" : heading(c, tab, today);
                const before = i ? heading(list[i - 1], tab, today) : "";
                return (
                  <Fragment key={c.id}>
                    {head && head !== before && (
                      <h3 className="divider">{head}</h3>
                    )}
                    <Row
                      item={c}
                      role={role}
                      now={now}
                      chosen={c.id === item?.id}
                      dated={!!head && tab === 0}
                      mixed={!!query || doubtful}
                      open={() => choose(c)}
                      act={
                        news || c.owner !== role
                          ? undefined
                          : () => {
                              setFocus(c.id);
                              show(answer(c) ? "follow" : "answer", {
                                fromList: true,
                              });
                            }
                      }
                    />
                  </Fragment>
                );
              })}
            </div>
            {query && (news || !list.length) && (
              <button
                className="outline asNew"
                onClick={() => show("new", { initial: interpret(query, role) })}
              >
                <Plus />
                No está: cargarla como nueva
              </button>
            )}
            {!list.length && !news && (
              <div className="empty">
                <Inbox size={36} />
                <h3>
                  {query
                    ? "Sin coincidencias"
                    : mine.length
                      ? [
                          "Nada sin responder",
                          "Ninguna respondida",
                          "Ninguna terminada",
                        ][tab]
                      : "Todavía no hay consultas"}
                </h3>
                <p>
                  {query
                    ? "Probá con la hora en que llegó, como 1012, la zona o la seña."
                    : mine.length
                      ? ""
                      : "Pegá un chat, elegí una captura o contá qué pasó."}
                </p>
              </div>
            )}
            <div className="legend">
              {
                {
                  ejemplos: "Consultas inventadas",
                  practica: "Práctica",
                  anteriores: "Registros de una versión anterior",
                }[space]
              }{" "}
              · Guardado solo en este dispositivo
            </div>
          </section>
          {item ? (
            <Detail
              key={item.id}
              item={item}
              role={role}
              now={now}
              joined={db.cases.filter((c) => c.same === item.id)}
              back={() => setMobile(false)}
              hand={() => void hand(item)}
              open={(id) => setFocus(id)}
              fix={(index) => show("fix", { index })}
              act={(what) => {
                if (what === "split")
                  return saveCase(split(item, role), item.id + " separada");
                show(what === "data" ? "fix" : what);
              }}
            />
          ) : (
            <article className="idle">
              <ClipboardPaste size={36} />
              <h3>Pegá un chat acá</h3>
              <p>
                Copiá los mensajes en WhatsApp Web y apretá <kbd>Ctrl</kbd>{" "}
                <kbd>V</kbd>. Pueden ser varios chats juntos, o una captura.
              </p>
              <p>O elegí una consulta de la lista para ver su historia.</p>
            </article>
          )}
        </div>
      </main>
      <footer>
        <button onClick={() => view()}>
          <Inbox />
          Consultas
        </button>
        <button className="primary" onClick={() => show("new")}>
          <Plus />
          Nueva
        </button>
        <button onClick={() => show("day")}>
          <CalendarCheck />
          Jornada
        </button>
      </footer>
      {message && (
        <div className="toast" role="status">
          {message}
          {last && (last.name || last.after === db) && (
            <button onClick={last.undo}>{last.name ?? "Corregir"}</button>
          )}
        </div>
      )}
      <dialog
        ref={ref}
        onCancel={() => setModal(null)}
        aria-labelledby="heading"
      >
        {(modal === "new" || modal === "answer") && (
          <Capture
            key={session.id}
            role={role}
            cases={known}
            target={modal === "answer" ? item : undefined}
            initial={session.initial}
            chat={session.chat}
            asNew={(chat) => show("new", { chat })}
            receive={receive}
            carry={session.carry}
            notice={session.notice}
            incoming={session.incoming}
            several={(drafts, table, note) =>
              show("several", { batch: { drafts, table, note } })
            }
            asUpdate={(text) => {
              keepDraft(draftKey(role));
              setModal(null);
              view();
              filter(text);
            }}
            save={capture}
            resume={resume}
            close={() => setModal(null)}
          />
        )}
        {modal === "several" && session.batch && (
          <Several
            key={session.id}
            role={role}
            cases={known}
            drafts={session.batch.drafts}
            ignored={session.batch.table?.ignored}
            skipped={session.batch.table?.skipped}
            note={session.batch.note}
            save={saveSeveral}
            close={() => setModal(null)}
          />
        )}
        {modal === "follow" && item && (
          <Follow
            key={session.id}
            role={role}
            target={item}
            initial={session.follow}
            chat={session.chat}
            save={(c) =>
              saveCase(
                c,
                c.id + " actualizada · " + situationText[situation(c)],
              )
            }
            asNew={(chat) => show("new", { chat })}
            answerWith={(initial) =>
              show("answer", { fromList: session.fromList, initial })
            }
            close={() => setModal(null)}
          />
        )}
        {modal === "fix" && item && (
          <Fix
            key={session.id}
            role={role}
            target={item}
            index={session.index}
            save={(c) =>
              saveCase(
                c,
                group(item) > 0 && group(c) === 0
                  ? c.id + " corregida · Vuelve a estar por responder"
                  : c.id + " actualizada",
              )
            }
            close={() => setModal(null)}
          />
        )}
        {modal === "day" && (
          <Day
            key={session.id}
            db={db}
            role={role}
            day={session.day}
            save={(day, closing, checked) => {
              const at = clock();
              setNow(at);
              save({
                cases: db.cases.map((c) =>
                  checked.includes(c.id)
                    ? {
                        ...c,
                        events: [
                          ...c.events,
                          hit("Control", at, role, "Revisado al cerrar el día"),
                        ],
                      }
                    : c,
                ),
                days: { ...db.days, [role + day]: closing },
              });
              toast("Cierre guardado · " + dayName(day));
              setLast(undefined);
              setModal(null);
            }}
            add={(day) =>
              show("new", {
                carry: { channel: ownWhatsApp(role), start: emptyTime(day) },
              })
            }
            answer={(c) => {
              setFocus(c.id);
              show("answer", { fromList: true });
            }}
            send={() => show("team")}
            close={() => setModal(null)}
          />
        )}
        {modal === "team" && (
          <Team db={db} origin={originOf(space)} close={() => setModal(null)} />
        )}
        {modal === "spaces" && (
          <Spaces
            space={space}
            db={db}
            enter={(next) => {
              move(next);
              toast("Estás en " + spaceNames[next]);
              setModal(null);
            }}
            restore={() => replace(seed(), "Ejemplos restaurados")}
            empty={() => {
              backUp(db);
              replace({ cases: [], days: {} }, "Práctica vacía");
            }}
            recover={(old) => replace(old, "Práctica recuperada")}
            close={() => setModal(null)}
          />
        )}
        {modal === "guide" && (
          <Help
            tryChat={() => {
              if (space !== "ejemplos") move("ejemplos");
              show("new", { incoming: { text: sample(), files: [] } });
            }}
            spaces={() => show("spaces")}
            data={() => show("team")}
            close={() => setModal(null)}
          />
        )}
        {(modal === "pass" || modal === "flag" || modal === "clear") &&
          item && (
            <Step
              key={session.id}
              what={modal}
              item={item}
              role={role}
              known={known}
              cases={db.cases}
              save={step}
              close={() => setModal(null)}
            />
          )}
      </dialog>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
install();
