import { Link } from "react-router-dom";
import { timeState, type AgendaDay, type AgendaItem } from "../lib/agenda";
import { formatDay, formatTime, relativeDay, toNaiveIso } from "../lib/time";
import { toneOf } from "./tones";
import { subjectVar } from "./ui";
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

function Badge({ marker }: { marker: Marker }) {
  if (marker !== "now" && marker !== "next") return null;
  return <span className="mr-2 rounded bg-ink px-1.5 py-0.5 text-xs font-semibold text-surface">{marker === "now" ? "Now" : "Next"}</span>;
}

// Same kind colors as the Plan calendar: study blocks dashed crimson, deadlines yellow and dashed; anything over turns plain.
function ItemBlock({ item, marker, color }: { item: AgendaItem; marker: Marker; color?: string }) {
  const time = item.end ? `${formatTime(item.start)} – ${formatTime(item.end)}` : formatTime(item.start);
  const past = marker === "past";
  const tone = toneOf(item);
  const base = "rounded-md border px-3 py-2";
  const ended = "border-line bg-surface text-ink-soft";
  if (item.kind === "session") {
    return (
      <Link to={item.link ?? "/today"} className={`${base} block hover:brightness-95 ${past ? `${ended} hover:bg-muted` : `${tone.block} text-ink`}`}>
        <span className={`label block ${past ? "" : tone.label}`}>
          <Badge marker={marker} />
          Study · {time}
          {past && " · Ended"}
        </span>
        <span className="block font-semibold leading-tight">{item.title}</span>
        <span className="flex items-center gap-2 text-sm">
          {color && <span aria-hidden className="subject-fill h-2.5 w-2.5 shrink-0 rounded-sm" style={subjectVar(color)} />}
          {item.detail}
        </span>
      </Link>
    );
  }
  if (item.kind === "due") {
    return (
      <div className={`${base} ${tone.block}`}>
        <span className={`label block ${past ? "!text-danger" : tone.label}`}>
          <Badge marker={marker} />
          {past ? "Overdue" : "Deadline"} · {time}
        </span>
        <span className="block font-semibold leading-tight">{item.title}</span>
      </div>
    );
  }
  return (
    <div className={`${base} ${past ? ended : tone.block}`}>
      <span className={`label block ${past ? "" : tone.label}`}>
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
