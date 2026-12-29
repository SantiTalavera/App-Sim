import { Fragment, useEffect, useState, useRef, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import {
  Inbox,
  CalendarCheck,
  Plus,
  ChevronDown,
  ChevronRight,
  X,
  MessageCircle,
  MessageCirclePlus,
  Phone,
  Globe2,
  Building2,
  House,
  Trees,
  Store,
  CircleHelp,
  Check,
  RotateCcw,
  Flag,
  CheckCheck,
  UserRound,
  Send,
  Search,
  ClipboardPaste,
  FileUp,
} from "lucide-react";
import "@fontsource-variable/manrope/index.css";
import "./style.css";
import type { Table } from "./batch";
import { Capture } from "./Capture";
import type { Chat } from "./chat";
import {
  asMoment,
  clearDrafts,
  draftKey,
  emptyTime,
  keepDraft,
  laterDay,
  ownWhatsApp,
  lastPassOf,
  nextId,
  prefer,
  preferences,
  record,
  tidy,
  timeProblem,
  type Draft,
} from "./draft";
import { Day, dayName, unclosed } from "./Day";
import { Detail } from "./Detail";
import { EventTime } from "./EventTime";
import { locate, search as find } from "./find";
import { Fix } from "./Fix";
import {
  blankFollow,
  fit,
  join,
  joinProblem,
  newItem,
  split,
  type FollowDraft,
} from "./followup";
import { Follow } from "./Follow";
import { arrive, install } from "./install";
import { interpret, interpretUpdate } from "./interpret";
import { Several } from "./Several";
import { ticket } from "./study";
import { Team } from "./Team";
import {
  answer,
  clock,
  doubts,
  dayOf,
  duration,
  when,
  group,
  hit,
  inconsistency,
  involves,
  lastMove,
  nameOf,
  situation,
  situationText,
  steps,
  key,
  load,
  local,
  parse,
  roles,
  seed,
  title,
  types,
  type Case,
  type State,
} from "./model";

const tabs = ["Sin respuesta", "Respondidas", "Terminadas"];
const names = {
  new: "Nueva consulta",
  several: "Varias consultas",
  answer: "Primera respuesta",
  follow: "Novedad",
  fix: "Corregir",
  pass: "Derivar consulta",
  flag: "Enviar a revisión",
  clear: "Revisar duda",
  day: "Cierre de jornada",
  team: "Datos del estudio",
  guide: "Cómo probar el flujo",
  reset: "Reiniciar el prototipo",
};
type Modal = keyof typeof names;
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
const typeIcon = (type: string) =>
  type === "Departamento"
    ? Building2
    : type === "Terreno"
      ? Trees
      : type === "Local"
        ? Store
        : House;
const channelIcon = (ch: string) =>
  ch === "Portal" ? Globe2 : ch === "Teléfono" ? Phone : MessageCircle;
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
  return dayOf(c.events[0]) === today ? "Hoy" : "De días anteriores";
}
function App() {
  const [db, save] = useState<State>(load);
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
  const [error, warn] = useState("");
  const [offline, volatile] = useState(false);
  const [search, filter] = useState("");
  const [doubtful, review] = useState(false);
  const [passTime, setPass] = useState(emptyTime);
  const [session, setSession] = useState<Session>({ id: 0 });
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const t = setInterval(() => setNow(clock()), 10000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(db));
    } catch {
      volatile(true);
    }
  }, [db]);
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
    else ref.current?.close();
  }, [modal]);
  useEffect(() => {
    // Otra pestaña guardó algo: se toma en vez de pisarlo.
    const sync = (e: StorageEvent) => {
      if (e.key !== key || !e.newValue) return;
      try {
        save(parse(e.newValue));
      } catch {
        /* Se conserva lo que esta pestaña tiene */
      }
    };
    addEventListener("storage", sync);
    // Pide que el teléfono no borre los registros si le falta espacio.
    void navigator.storage?.persist?.().catch(() => {});
    return () => removeEventListener("storage", sync);
  }, []);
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
  const first = item?.events[0];
  const missed = unclosed(db, role);
  const today = local(now).slice(0, 10);
  const dayKey = role + today;
  function show(m: Modal, next: Omit<Session, "id"> = {}) {
    warn("");
    setPass(emptyTime());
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
        ...session,
        initial: draft,
        notice: undefined,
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
        show("several", { batch: session.batch });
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
    if (chat)
      return show(answer(c) || c.owner !== role ? "follow" : "answer", {
        chat,
      });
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
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    const get = (k: string) => String(values.get(k) ?? "");
    const real = clock();
    setNow(real);
    if (modal === "reset") {
      const empty = get("start") === "vacia";
      save(empty ? { cases: [], days: {} } : seed());
      clearDrafts();
      view();
      toast(empty ? "Lista vacía" : "Ejemplos restaurados");
      setModal(null);
      return;
    }
    if (modal === "guide") {
      setModal(null);
      return;
    }
    if (!item || !first) return;
    const c = { ...item, events: [...item.events] };
    if (modal === "pass") {
      const dest = get("dest");
      const day = laterDay(passTime, dayOf(first));
      const end = asMoment({ ...passTime, day, time: tidy(passTime.time) });
      if (!Number.isFinite(end.at))
        return warn(
          "Falta el día o la hora del pase. Van 4 números, como 1015.",
        );
      const order = timeProblem(first, end, lastPassOf(item));
      if (order) return warn(order.text);
      if (get("ack"))
        c.events.push(hit("Acuse", end, role, "Aviso de derivación"));
      c.events.push(hit("Pase", end, role, "A " + dest));
      const wrong = inconsistency(c);
      if (wrong) return warn(wrong);
      c.owner = dest;
      publish(c, c.id + " pasó a " + dest, true);
      setLast({
        after: {
          ...db,
          cases: [c, ...db.cases.filter((y) => y.id !== c.id)],
        },
        name: "Avisarle",
        undo: () => void hand(c),
      });
    } else if (modal === "flag") {
      c.doubt = get("reason");
      c.events.push(hit("Revisión", real, role, c.doubt));
      publish(c, "Marcada para revisión");
    } else if (modal === "clear" && get("verdict") !== "ok") {
      const main = db.cases.find((x) => x.id === get("verdict"));
      const problem = joinProblem(item, main, db.cases);
      if (problem) return warn(problem);
      publish(
        join(item, main!.id, role),
        item.id + " quedó unida a " + main!.id,
      );
    } else if (modal === "clear") {
      c.doubt = undefined;
      c.events.push(
        hit("Aclaración", real, role, "Duda aclarada con el titular"),
      );
      publish(c, "Revisión registrada");
    }
  }
  const select = (
    caption: string,
    name: string,
    options: string[],
    initial?: string,
  ) => (
    <label>
      {caption}
      <select name={name} required defaultValue={initial ?? ""}>
        {!initial && (
          <option disabled value="">
            Elegí una opción
          </option>
        )}
        {options.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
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
          <button onClick={() => show("guide")}>
            <CircleHelp />
            Cómo probar
          </button>
          <button onClick={() => show("reset")}>
            <RotateCcw />
            Reiniciar demo
          </button>
        </div>
        <button
          className="compact"
          aria-label="Cómo probar"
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
              {summary}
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
                Sin cierre: {missed.slice(0, 3).map(dayName).join(", ")}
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
            {list.map((c, i) => {
              const Icon = typeIcon(c.type),
                Channel = channelIcon(c.events[0].detail);
              const state = situation(c);
              const head = query || doubtful ? "" : heading(c, tab, today);
              const before = i ? heading(list[i - 1], tab, today) : "";
              return (
                <Fragment key={c.id}>
                  {head && head !== before && (
                    <h3 className="divider">{head}</h3>
                  )}
                  <div
                    className={"record " + (c.id === item?.id ? "chosen" : "")}
                  >
                    <button className="openRecord" onClick={() => choose(c)}>
                      <span
                        className={"square tone" + (types.indexOf(c.type) % 4)}
                      >
                        <Icon size={23} />
                      </span>
                      <span className="copy">
                        <small>
                          {c.id} · {c.op}
                        </small>
                        <strong>{nameOf(c)}</strong>
                        <span className="sub">
                          <Channel size={14} />
                          {c.ref && c.type !== "Sin determinar"
                            ? title(c)
                            : c.events[0].detail}
                        </span>
                        {(query || doubtful) && (
                          <span className="sub">
                            {c.owner === role
                              ? situationText[state]
                              : "La tiene " + c.owner}
                          </span>
                        )}
                        {c.doubt && (
                          <span className="sub warn">
                            <Flag size={13} />
                            {c.doubt}
                          </span>
                        )}
                      </span>
                      <span className="edge">
                        {when(c.events[0], now)}
                        {state !== "responder" && <ChevronRight size={17} />}
                      </span>
                    </button>
                    {!news && c.owner === role && group(c) < 2 && (
                      <button
                        className="quick"
                        aria-label={
                          (answer(c) ? "Novedad " : "Ya respondí ") + c.id
                        }
                        onClick={() => {
                          setFocus(c.id);
                          show(answer(c) ? "follow" : "answer", {
                            fromList: true,
                          });
                        }}
                      >
                        {answer(c) ? (
                          <MessageCirclePlus size={16} />
                        ) : (
                          <CheckCheck size={16} />
                        )}
                        {answer(c) ? "Novedad" : "Ya respondí"}
                      </button>
                    )}
                  </div>
                </Fragment>
              );
            })}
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
                  {query ? "Sin coincidencias" : "Sin consultas en esta vista"}
                </h3>
                <p>
                  {query
                    ? "Probá con la hora del primer mensaje, como 1012, la zona o la seña."
                    : "Podés registrar una consulta o cambiar de perfil."}
                </p>
              </div>
            )}
            <div className="legend">Datos ficticios · Guardado local</div>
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
        {modal === "team" && <Team db={db} close={() => setModal(null)} />}
        {modal &&
          modal !== "day" &&
          modal !== "team" &&
          modal !== "new" &&
          modal !== "several" &&
          modal !== "answer" &&
          modal !== "follow" &&
          modal !== "fix" && (
            <form key={modal} onSubmit={submit} onChange={() => warn("")}>
              <div className="modalHead">
                <h2 id="heading">{names[modal]}</h2>
                <button
                  type="button"
                  aria-label="Cerrar"
                  onClick={() => setModal(null)}
                >
                  <X />
                </button>
              </div>
              {["pass", "flag", "clear"].includes(modal) && item && first && (
                <p className="hint">
                  {item.id} · {nameOf(item)} · {when(first, now)}
                </p>
              )}
              {modal === "pass" && item && first && (
                <>
                  {select(
                    "Derivar a",
                    "dest",
                    roles.filter((r) => r !== role),
                  )}
                  <EventTime
                    name="end"
                    legend="¿Cuándo la derivaste?"
                    exact
                    draft={passTime}
                    day={laterDay(passTime, dayOf(first))}
                    change={setPass}
                  />
                  {!answer(item) && (
                    <label className="tick">
                      <input type="checkbox" name="ack" />
                      Avisé al interesado en ese momento
                    </label>
                  )}
                  <p className="help">
                    {answer(item)
                      ? "Cambia quién la sigue. La primera atención no se modifica."
                      : "La ficha pasará a la otra bandeja y la espera seguirá desde el arribo original."}
                  </p>
                </>
              )}
              {modal === "flag" && (
                <>
                  {select("¿Qué hay que verificar?", "reason", doubts)}
                  <p>
                    La consulta sigue en su bandeja con una marca para revisar.
                  </p>
                </>
              )}
              {modal === "clear" && item && (
                <>
                  <label>
                    ¿Qué verificaste sobre «{item.doubt}»?
                    <select name="verdict" defaultValue="ok">
                      <option value="ok">
                        Está aclarada, la ficha es válida
                      </option>
                      {known
                        .filter((c) => c.id !== item.id && !c.same)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            Es la misma que {c.id} · {nameOf(c)} ·{" "}
                            {when(c.events[0], now)}
                          </option>
                        ))}
                    </select>
                  </label>
                  <p className="help">
                    Si es la misma, esta ficha se conserva unida a la otra y
                    deja de sumar un arribo. Se puede separar después.
                  </p>
                </>
              )}
              {modal === "guide" && (
                <>
                  <p>
                    Usá datos ficticios. Todo queda en este navegador. Cambiar
                    el perfil simula la vista de otra persona.
                  </p>
                  <ol>
                    <li>
                      Tocá Nueva y pegá un chat, elegí una captura o contalo en
                      una frase. También podés pegar varios chats juntos. Con
                      botones se carga a mano.
                    </li>
                    <li>
                      Si la consulta ya estaba en la lista, tocá Ya respondí
                      cuando la contestes. No hace falta cargar cada mensaje.
                    </li>
                    <li>
                      Para derivar, abrí la consulta y tocá Derivar. Cambiá de
                      perfil para verla del otro lado.
                    </li>
                    <li>
                      En el cuadro de búsqueda escribí 1012 para encontrar una
                      consulta por su hora, o «el del departamento respondió
                      1530» para contar una novedad.
                    </li>
                    <li>
                      Al final del día, en Jornada, contá cuántas te entraron.
                      El lápiz de cada hecho corrige sin borrar lo anterior.
                    </li>
                  </ol>
                  <button
                    type="button"
                    className="outline"
                    onClick={() => show("reset")}
                  >
                    <RotateCcw />
                    Reiniciar demo
                  </button>
                </>
              )}
              {modal === "reset" && (
                <>
                  <p>Se borra todo lo cargado en este navegador.</p>
                  <label className="tick">
                    <input
                      type="radio"
                      name="start"
                      value="ejemplos"
                      defaultChecked
                    />
                    Volver a los ejemplos ficticios
                  </label>
                  <label className="tick">
                    <input type="radio" name="start" value="vacia" />
                    Empezar con la lista vacía
                  </label>
                </>
              )}
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <button className="primary save">
                {modal === "pass" ? <Send /> : <Check />}
                {
                  {
                    pass: "Confirmar pase",
                    flag: "Enviar a revisión",
                    clear: "Confirmar revisión",
                    reset: "Reiniciar",
                    guide: "Entendido",
                  }[modal]
                }
              </button>
            </form>
          )}
      </dialog>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
install();
