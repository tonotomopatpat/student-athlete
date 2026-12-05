import { Link } from "react-router-dom";
import { timeState, type AgendaDay, type AgendaItem } from "../lib/agenda";
import { formatDay, formatTime, relativeDay, toNaiveIso } from "../lib/time";
import { useSubjectColor } from "./useSubjectColor";

const KIND_LABEL: Record<string, string> = {
  class: "Class",
  exam: "Exam",
  training: "Training",
  competition: "Game day",
  travel: "Travel",
  other: "Busy",
};

const isRelative = (date: Date) => ["Today", "Tomorrow"].includes(relativeDay(toNaiveIso(date)));
const dayTitle = (date: Date) => (isRelative(date) ? relativeDay(toNaiveIso(date)) : formatDay(date, "long"));

type Marker = "past" | "now" | "next" | "later";

function Badge({ marker, inverted = false }: { marker: Marker; inverted?: boolean }) {
  if (marker !== "now" && marker !== "next") return null;
  const tone = inverted ? "bg-white text-ink" : "bg-ink text-white";
  return <span className={`mr-2 rounded px-1.5 py-0.5 text-xs font-semibold ${tone}`}>{marker === "now" ? "Now" : "Next"}</span>;
}

// Study blocks take the subject's color, commitments are grey, deadlines yellow and dashed; anything over turns white.
function ItemBlock({ item, marker, color }: { item: AgendaItem; marker: Marker; color?: string }) {
  const time = item.end ? `${formatTime(item.start)} – ${formatTime(item.end)}` : formatTime(item.start);
  const past = marker === "past";
  const base = "rounded-md border px-3 py-2";
  const ended = "border-line bg-surface text-ink-soft";
  if (item.kind === "session") {
    const background = color ?? "var(--color-ink)";
    return (
      <Link
        to={item.link ?? "/today"}
        className={`${base} block ${past ? `${ended} hover:bg-muted` : "border-transparent text-white hover:brightness-110"}`}
        style={past ? undefined : { backgroundColor: background }}
      >
        <span className={`label block ${past ? "" : "!text-white"}`}>
          <Badge marker={marker} inverted />
          {past && <span aria-hidden className="mr-2 inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: background }} />}
          Study · {time}
          {past && " · Ended"}
        </span>
        <span className="block font-semibold leading-tight">{item.title}</span>
        <span className="text-sm">{item.detail}</span>
      </Link>
    );
  }
  if (item.kind === "due") {
    return (
      <div className={`${base} border-dashed border-deadline-ink bg-deadline`}>
        <span className={`label block ${past ? "!text-danger" : "!text-deadline-ink"}`}>
          <Badge marker={marker} />
          {past ? "Overdue" : "Deadline"} · {time}
        </span>
        <span className="block font-semibold leading-tight">{item.title}</span>
      </div>
    );
  }
  return (
    <div className={`${base} ${past ? ended : "border-transparent bg-muted"}`}>
      <span className="label block">
        <Badge marker={marker} />
        {KIND_LABEL[item.commitmentKind ?? "other"]} · {time}
        {past && " · Ended"}
      </span>
      <span className="block font-medium leading-tight">{item.title}</span>
    </div>
  );
}

export function Timeline({ days, emptyLabel = "Nothing scheduled" }: { days: AgendaDay[]; emptyLabel?: string }) {
  const colorOf = useSubjectColor();
  const now = toNaiveIso(new Date());
  const next = days.flatMap((day) => day.items).find((item) => timeState(item, now) === "upcoming");
  const markerFor = (item: AgendaItem): Marker => {
    const state = timeState(item, now);
    if (state === "upcoming") return item.key === next?.key ? "next" : "later";
    return state;
  };
  return (
    <div className="space-y-6">
      {days.map((day) => (
        <section key={day.key} aria-labelledby={`day-${day.key}`}>
          <h3 id={`day-${day.key}`} className="mb-2 flex items-baseline gap-3 border-b border-line pb-1">
            <span className="font-medium">{dayTitle(day.date)}</span>
            {isRelative(day.date) && <span className="label">{formatDay(day.date, "short")}</span>}
          </h3>
          {day.items.length === 0 ? (
            <p className="text-ink-soft">{emptyLabel}</p>
          ) : (
            <ol className="space-y-2">
              {day.items.map((item) => (
                <li key={item.key} className="grid grid-cols-[4.5rem_1fr] items-start gap-3">
                  <span className="num pt-2 text-sm text-ink-soft">{formatTime(item.start).replace(" ", "\u00a0")}</span>
                  <ItemBlock
                    item={item}
                    marker={markerFor(item)}
                    color={item.topicName ? colorOf({ subjectName: item.detail, topicName: item.topicName }) : undefined}
                  />
                </li>
              ))}
            </ol>
          )}
        </section>
      ))}
    </div>
  );
}
