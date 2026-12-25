import { useEffect, useState, useRef, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import {
  Inbox,
  CalendarCheck,
  Plus,
  ChevronDown,
  ChevronRight,
  Clock3,
  X,
  ArrowLeft,
  ArrowRightLeft,
  MessageCircle,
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
  Info,
  Search,
  ClipboardCheck,
} from "lucide-react";
import "@fontsource-variable/manrope/index.css";
import "./style.css";
import { EventTime, asMoment, currentTime } from "./EventTime";
import { Scene } from "./Scene";
import {
  actions,
  answer,
  channels,
  clock,
  doubts,
  elapsed,
  dayOf,
  duration,
  precedes,
  when,
  group,
  hit,
  key,
  label,
  load,
  local,
  operations,
  roles,
  seed,
  title,
  timeline,
  types,
  zones,
  type Case,
  type State,
} from "./model";

const tabs = ["Pendientes", "En revisión", "Historial"];
const names = {
  new: "Nueva consulta",
  answer: "Registrar atención",
  pass: "Derivar consulta",
  flag: "Enviar a revisión",
  clear: "Quitar marca de revisión",
  day: "Cierre de jornada",
  guide: "Cómo probar el flujo",
  reset: "Reiniciar el prototipo",
};
type Modal = keyof typeof names;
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
function App() {
  const [db, save] = useState<State>(load);
  const [now, setNow] = useState(clock);
  const [role, setRole] = useState(roles[0]);
  const [mobile, setMobile] = useState(false);
  const [tab, setTab] = useState(0);
  const [focus, setFocus] = useState("");
  const [modal, setModal] = useState<Modal | null>(null);
  const [message, toast] = useState("");
  const [error, warn] = useState("");
  const [offline, volatile] = useState(false);
  const [search, filter] = useState("");
  const [startTime, setStart] = useState(currentTime);
  const [endTime, setEnd] = useState(currentTime);
  const [immediate, respond] = useState(false);
  const [pendingReview, review] = useState(false);
  const [newChannel, pick] = useState(channels[0]);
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
    const t = setTimeout(() => toast(""), 4200);
    return () => clearTimeout(t);
  }, [message]);
  useEffect(() => {
    if (modal) ref.current?.showModal();
    else ref.current?.close();
  }, [modal]);
  const mine = db.cases.filter((x) => x.owner === role);
  const list = mine.filter(
    (x) =>
      group(x) === tab &&
      [title(x), x.id, x.op, x.events[0].detail]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const item = list.find((x) => x.id === focus) ?? list[0];
  const first = item?.events[0];
  const h2 = item && answer(item);
  const start = modal === "new" ? asMoment(startTime) : first;
  const end = asMoment(endTime);
  const attending = modal === "answer" || (modal === "new" && immediate);
  const measured = h2 && duration(first, h2);
  const lastPass = item?.events.filter((e) => e.kind === "Pase").at(-1);
  const beforePass =
    (modal === "answer" || modal === "pass") &&
    lastPass &&
    precedes(end, lastPass);
  const preview = attending && !beforePass ? duration(start, end) : null;
  const today = local(now).slice(0, 10);
  const dayKey = role + today;
  function show(m: Modal) {
    warn("");
    setStart(currentTime());
    setEnd(currentTime());
    respond(false);
    review(false);
    pick(role === roles[0] ? channels[0] : channels[1]);
    setModal(m);
  }
  function view(t = 0, id = "", detail = false) {
    setTab(t);
    setFocus(id);
    filter("");
    setMobile(detail);
    window.scrollTo(0, 0);
  }
  function publish(c: Case, msg: string, redirect = false) {
    save({ ...db, cases: [c, ...db.cases.filter((y) => y.id !== c.id)] });
    view(redirect ? 0 : group(c), redirect ? "" : c.id, !redirect);
    toast(msg);
    setModal(null);
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    const get = (k: string) => String(values.get(k) ?? "");
    const real = clock();
    setNow(real);
    if (modal === "reset") {
      save(seed());
      view();
      setRole(roles[0]);
      toast("Ejemplos restaurados");
      setModal(null);
      return;
    }
    if (modal === "day") {
      if (
        get("coverage").includes("cero") &&
        db.cases.some(
          (x) => x.events[0].by === role && dayOf(x.events[0]) === today,
        )
      )
        return warn(
          "Ya hay pedidos registrados en esta cuenta hoy. Revisá la cobertura.",
        );
      save({ ...db, days: { ...db.days, [dayKey]: get("coverage") } });
      toast("Cierre guardado en este navegador");
      setModal(null);
      return;
    }
    if (modal === "guide") {
      setModal(null);
      return;
    }
    if (modal === "new" || modal === "pass" || attending) {
      const times = attending || modal === "pass" ? [start, end] : [start];
      if (
        times.some((t) =>
          t.at === null ? !t.day || !t.reason : !Number.isFinite(t.at),
        )
      )
        return warn("Revisá la fecha y hora ingresada.");
      if (times.some((t) => precedes({ at: real }, t)))
        return warn("Revisá la fecha y la hora. El evento todavía no ocurrió.");
      if ((attending || modal === "pass") && precedes(end, start))
        return warn(
          "El evento es anterior al pedido. Revisá la fecha y la hora.",
        );
      if (beforePass)
        return warn(
          "El evento es anterior al último pase. Revisá quién atendió primero o marcá una duda en la ficha.",
        );
    }
    const act = () => hit("H2", end, role, get("action") + " · " + get("via"));
    if (modal === "new") {
      const events = [hit("Arribo", start, role, newChannel)];
      if (immediate) events.push(act());
      if (pendingReview)
        events.push(hit("Revisión", real, role, get("reason")));
      const id =
        "AS-" +
        String(
          Math.max(...db.cases.map((x) => Number(x.id.slice(3)))) + 1,
        ).padStart(3, "0");
      publish(
        {
          id,
          owner: role,
          op: get("op"),
          type: get("type"),
          zone: get("zone"),
          events,
          doubt: get("reason") || undefined,
        },
        "Consulta " + id + " registrada",
      );
      return;
    }
    const c = { ...item, events: [...item.events] };
    if (modal === "pass") {
      const dest = get("dest");
      if (get("ack") && !c.events.some((x) => x.kind === "Acuse"))
        c.events.push(hit("Acuse", end, role, "Aviso de derivación · H1"));
      c.events.push(hit("Pase", end, role, "A " + dest));
      c.owner = dest;
      publish(
        c,
        c.id + " pasó a " + dest + ". Cambiá de perfil para verla.",
        true,
      );
    } else if (modal === "answer") {
      c.events.push(act());
      publish(c, "Atención guardada · " + (preview ?? "Sin demora calculable"));
    } else if (modal === "flag") {
      c.doubt = get("reason");
      c.events.push(hit("Revisión", real, role, c.doubt));
      publish(c, "Marcada para revisión");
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
                  aria-pressed={tab === i}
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
                placeholder="Buscar por código, tipo o zona"
                aria-label="Buscar consulta"
                value={search}
                onChange={(e) => filter(e.target.value)}
              />
            </div>
            {list.map((c) => {
              const Icon = typeIcon(c.type),
                Channel = channelIcon(c.events[0].detail);
              return (
                <button
                  className={"record " + (c.id === item.id ? "chosen" : "")}
                  key={c.id}
                  onClick={() => {
                    setFocus(c.id);
                    setMobile(true);
                    window.scrollTo(0, 0);
                  }}
                >
                  <span className={"square tone" + (types.indexOf(c.type) % 4)}>
                    <Icon size={23} />
                  </span>
                  <span className="copy">
                    <small>
                      {c.id} · {c.op}
                    </small>
                    <strong>{title(c)}</strong>
                    <span className="sub">
                      <Channel size={14} />
                      {c.events[0].detail}
                    </span>
                  </span>
                  <span className="edge">
                    {when(c.events[0], now)}
                    <ChevronRight size={17} />
                  </span>
                </button>
              );
            })}
            {!list.length && (
              <div className="empty">
                <Inbox size={36} />
                <h3>
                  {search ? "Sin coincidencias" : "Sin consultas en esta vista"}
                </h3>
                <p>
                  {search
                    ? "Probá otra búsqueda."
                    : "Podés registrar una consulta o cambiar de perfil."}
                </p>
              </div>
            )}
            <div className="legend">Datos ficticios · Guardado local</div>
          </section>
          {item ? (
            <article key={item.id}>
              <button className="back" onClick={() => setMobile(false)}>
                <ArrowLeft />
                Consultas
              </button>
              <div className="image">
                <Scene type={item.type} />
                <b>{item.id}</b>
              </div>
              <div className="inside">
                <small>{item.op}</small>
                <h2>{title(item)}</h2>
                <div className={"status " + (h2 ? "ok" : "")}>
                  {h2 ? <CheckCheck /> : <Clock3 />}
                  {h2
                    ? measured
                      ? "Atención en " + measured
                      : "Atendida · Demora sin calcular"
                    : first.at === null
                      ? "En espera · Sin hora de arribo"
                      : "En espera · " + elapsed(now - first.at)}
                </div>
                {item.doubt && (
                  <p className="issue">
                    <Flag size={16} /> {item.doubt}
                  </p>
                )}
                <h3>Actividad</h3>
                {item.events.some((e) => e.at === null) && (
                  <p className="note">
                    Falta una hora. Se muestra el orden de carga y se conserva
                    la fecha de cada hecho.
                  </p>
                )}
                {timeline(item).map((event, i) => (
                  <div className="event" key={i}>
                    <time>{when(event, now)}</time>
                    <i />
                    <div>
                      <b>
                        {
                          {
                            Arribo: "Consulta recibida",
                            Acuse: "Acuse de derivación",
                            Pase: "Consulta derivada",
                            H2: "Primera atención",
                            Revisión: "En revisión",
                            Aclaración: "Revisión completada",
                          }[event.kind]
                        }
                      </b>
                      <p>
                        {event.detail} · {event.by}
                      </p>
                      {event.at === null && <p>{event.reason}</p>}
                      {(event.at === null ||
                        event.saved - event.at >= 60000) && (
                        <p>Carga {label(event.saved, now)}</p>
                      )}
                    </div>
                  </div>
                ))}
                <div className="actions">
                  {!h2 && (
                    <>
                      <button
                        className="primary"
                        onClick={() => show("answer")}
                      >
                        <CheckCheck />
                        Registrar atención
                      </button>
                      <button className="outline" onClick={() => show("pass")}>
                        <ArrowRightLeft />
                        Derivar
                      </button>
                    </>
                  )}
                  <button
                    className="flag"
                    onClick={() => show(item.doubt ? "clear" : "flag")}
                  >
                    <Flag size={15} />
                    {item.doubt ? "Revisar duda" : "Marcar duda"}
                  </button>
                </div>
              </div>
            </article>
          ) : (
            <article className="idle">
              <ClipboardCheck size={44} />
              <h3>Bandeja al día</h3>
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
        </div>
      )}
      <dialog
        ref={ref}
        onCancel={() => setModal(null)}
        aria-labelledby="heading"
      >
        {modal && (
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
            {["pass", "flag", "answer", "clear"].includes(modal) && (
              <p className="hint">
                {item.id} · {title(item)} · {when(first, now)}
              </p>
            )}
            {modal === "new" && (
              <>
                <label>
                  Canal del pedido
                  <select
                    value={newChannel}
                    onChange={(e) => pick(e.target.value)}
                  >
                    {channels.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <EventTime
                  name="start"
                  event="del primer pedido"
                  draft={startTime}
                  change={setStart}
                />
                <p className="help">
                  {startTime.dateOnly
                    ? "Se conserva el arribo sin calcular tiempos exactos."
                    : "Hora argentina. Usá la del pedido real, aunque lo cargues más tarde."}
                </p>
                <div className="pair">
                  {select("Operación", "op", operations, "Sin determinar")}
                  {select("Tipo de inmueble", "type", types, "Sin determinar")}
                </div>
                {select("Zona", "zone", zones, zones[0])}
                <label className="tick">
                  <input
                    type="checkbox"
                    checked={pendingReview}
                    onChange={(e) => review(e.target.checked)}
                  />
                  Tengo una duda sobre el pedido
                </label>
                {pendingReview && select("Motivo", "reason", doubts)}
                <label className="tick">
                  <input
                    type="checkbox"
                    checked={immediate}
                    onChange={(e) => respond(e.target.checked)}
                  />
                  Ya hubo atención efectiva
                </label>
              </>
            )}
            {attending && (
              <>
                <p className="note">
                  <Info />
                  Solo cuenta la primera acción humana que empezó a resolver el
                  pedido. Un saludo o aviso de pase queda como acuse.
                </p>
                {select("Primera acción", "action", actions)}
                {select(
                  "Canal de atención",
                  "via",
                  channels,
                  modal === "new"
                    ? newChannel
                    : role === roles[0]
                      ? channels[0]
                      : channels[1],
                )}
                <EventTime
                  name="end"
                  event="de atención"
                  draft={endTime}
                  change={setEnd}
                />
                <div className="estimate" aria-live="polite">
                  <span>Demora hasta la primera atención</span>
                  <strong>
                    {beforePass
                      ? "Revisá la hora del pase"
                      : start.at === null || end.at === null
                        ? "Sin calcular · Falta una hora"
                        : (preview ?? "Revisá los horarios")}
                  </strong>
                </div>
                {preview && end.at === start.at && (
                  <label className="tick" key={start.at ?? "same"}>
                    <input type="checkbox" name="sameMinute" required />
                    Confirmo que recibimos y atendimos el pedido en el mismo
                    minuto
                  </label>
                )}
              </>
            )}
            {modal === "pass" && (
              <>
                {select(
                  "Derivar a",
                  "dest",
                  roles.filter((r) => r !== role),
                )}
                <label>
                  Fecha y hora del pase
                  <input
                    type="datetime-local"
                    name="end"
                    required
                    value={endTime.value}
                    onChange={(e) =>
                      setEnd({ ...endTime, value: e.target.value })
                    }
                  />
                </label>
                {!item.events.some((e) => e.kind === "Acuse") && (
                  <label className="tick">
                    <input type="checkbox" name="ack" />
                    Avisé al interesado en ese momento
                  </label>
                )}
                <p className="help">
                  La ficha pasará a la otra bandeja y la espera seguirá desde el
                  arribo original.
                </p>
              </>
            )}
            {modal === "flag" && (
              <>
                {select("¿Qué hay que verificar?", "reason", doubts)}
                <p>La consulta conservará su código y quedará en revisión.</p>
              </>
            )}
            {modal === "clear" && (
              <p>
                Confirmá solo si el titular ya aclaró la duda y la ficha es
                válida. El motivo quedará en la actividad.
              </p>
            )}
            {modal === "day" && (
              <>
                <p>
                  {role} · {summary}
                </p>
                {select(
                  "Cobertura de hoy",
                  "coverage",
                  [
                    "Revisé todo y hubo pedidos",
                    "Revisé todo y hubo cero pedidos",
                    "Cobertura parcial",
                    "No pude verificar la jornada",
                  ],
                  db.days[dayKey],
                )}
                <p className="help">
                  Usá cero solo si verificaste la jornada completa. En la demo,
                  el cierre resume la cuenta de este perfil.
                </p>
              </>
            )}
            {modal === "guide" && (
              <>
                <p>
                  Usá datos ficticios. Todo queda en este navegador. Cambiar el
                  perfil simula la vista de otra persona.
                </p>
                <ol>
                  <li>Desde Oficina, abrí una consulta y elegí Derivar.</li>
                  <li>
                    Seleccioná Asesor R07. Al confirmar, cambiá al mismo perfil
                    en el selector de usuario.
                  </li>
                  <li>
                    Buscá el código recibido y registrá la primera atención.
                    Revisá el tiempo en Historial.
                  </li>
                  <li>
                    Probá marcar una duda y completar el cierre de jornada.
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
              <p>
                Se borrarán los cambios locales de la demo y se restaurarán las
                consultas ficticias.
              </p>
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
                  new: "Guardar consulta",
                  answer: "Guardar atención",
                  pass: "Confirmar pase",
                  flag: "Enviar a revisión",
                  clear: "Confirmar revisión",
                  day: "Guardar cierre",
                  reset: "Restaurar ejemplos",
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
