import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Panel, Surface } from "../components/Layout";
import { PageBand } from "../components/PageBand";
import { Button, Dialog, FormError, SelectInput, TextInput, buttonClass, errorMessage, useToast } from "../components/ui";
import { patch, post, type User } from "../lib/api";
import { useMe, useSignOut } from "../lib/auth";
import { clockToMinutes, minutesToClock } from "../lib/time";
import { currentPushState, disablePush, enablePush, type PushState } from "../lib/push";
import { useTheme, type ThemeChoice } from "../lib/theme";

const REMINDER_OPTIONS = [5, 10, 15, 30, 60];

function SettingsForm({ user }: { user: User }) {
  const client = useQueryClient();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [sport, setSport] = useState(user.sport ?? "");
  const [windowStart, setWindowStart] = useState(minutesToClock(user.study_window_start));
  const [windowEnd, setWindowEnd] = useState(minutesToClock(user.study_window_end === 1440 ? 1439 : user.study_window_end));
  const [buffer, setBuffer] = useState(String(user.buffer_minutes));
  const [reminder, setReminder] = useState(String(user.reminder_minutes));
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () =>
      patch<User>("/auth/me", {
        name,
        sport,
        study_window_start: clockToMinutes(windowStart),
        study_window_end: clockToMinutes(windowEnd),
        buffer_minutes: Number(buffer),
        reminder_minutes: Number(reminder),
      }),
    onSuccess: (updated) => {
      client.setQueryData(["me"], updated);
      void client.invalidateQueries({ queryKey: ["schedule"] });
      void client.invalidateQueries({ queryKey: ["recommendation"] });
      toast("Settings saved");
    },
    onError: (caught) => setError(errorMessage(caught)),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (clockToMinutes(windowEnd) - clockToMinutes(windowStart) < 60) {
      setError("Your study hours must span at least one hour.");
      return;
    }
    save.mutate();
  };
  const reminderOptions = REMINDER_OPTIONS.includes(user.reminder_minutes) ? REMINDER_OPTIONS : [...REMINDER_OPTIONS, user.reminder_minutes].sort((a, b) => a - b);
  return (
    // Two labelled groups instead of one long column of fields (feature 15 follow-up).
    <form onSubmit={submit} className="space-y-6">
      <fieldset>
        <legend className="mb-3 font-semibold">You</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput label="Name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} />
          <TextInput label="Sport" value={sport} onChange={(e) => setSport(e.target.value)} maxLength={80} />
        </div>
      </fieldset>
      <fieldset className="border-t border-line pt-5">
        <legend className="float-left mb-3 w-full font-semibold">Study hours</legend>
        <div className="clear-left grid gap-4 sm:grid-cols-2">
          {/* Side by side on phones too (feature 15). */}
          <div className="grid grid-cols-2 gap-3 sm:contents">
            <TextInput label="Study from" type="time" value={windowStart} onChange={(e) => setWindowStart(e.target.value)} required />
            <TextInput label="Study until" type="time" value={windowEnd} onChange={(e) => setWindowEnd(e.target.value)} required />
          </div>
          <TextInput
            label="Gap around commitments (minutes)"
            hint="Study sessions keep this much distance from classes, training and games."
            type="number"
            min={0}
            max={120}
            step={5}
            value={buffer}
            onChange={(e) => setBuffer(e.target.value)}
            required
          />
          <SelectInput label="Remind me before a session" value={reminder} onChange={(e) => setReminder(e.target.value)}>
            {reminderOptions.map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} minutes before
              </option>
            ))}
          </SelectInput>
        </div>
      </fieldset>
      <div className="space-y-3">
        <FormError message={error} />
        <Button type="submit" loading={save.isPending}>
          Save settings
        </Button>
      </div>
    </form>
  );
}

function ChangePassword() {
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const change = useMutation({
    mutationFn: () => post("/auth/change-password", { current_password: current, new_password: next }),
    onSuccess: () => {
      setCurrent("");
      setNext("");
      toast("Password changed. Other devices are signed out.");
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    change.mutate();
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <FormError message={change.isError ? errorMessage(change.error) : null} />
      <TextInput label="Current password" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
      <TextInput
        label="New password"
        type="password"
        autoComplete="new-password"
        required
        value={next}
        onChange={(e) => setNext(e.target.value)}
        hint="At least 8 characters."
      />
      <Button type="submit" variant="secondary" loading={change.isPending} disabled={!current || next.length < 8}>
        Change password
      </Button>
    </form>
  );
}

function DeleteAccount() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const remove = useMutation({
    mutationFn: () => post("/auth/delete-account", { password }),
    onSuccess: () => {
      client.clear();
      client.setQueryData(["me"], null);
      navigate("/login", { replace: true });
    },
  });
  const close = () => {
    setOpen(false);
    setPassword("");
    remove.reset();
  };
  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)}>
        Delete account
      </Button>
      <Dialog open={open} onClose={close} title="Delete your account?">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            remove.mutate();
          }}
          className="space-y-4"
        >
          <p>
            This removes your account and everything in it: schedule, subjects you made, uploaded files, answers, mastery and
            flashcards. It cannot be undone. Download your data first if you want a copy.
          </p>
          <FormError message={remove.isError ? errorMessage(remove.error) : null} />
          <TextInput label="Your password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={remove.isPending} disabled={!password}>
              Delete my account
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

const PUSH_COPY: Record<PushState, string> = {
  unsupported: "This browser does not support push notifications. Reminders still appear under Alerts.",
  blocked: "Notifications are blocked for this site. Allow them in your browser settings to turn this on.",
  off: "Get a reminder on this device before a study session, even when the app is closed.",
  on: "Reminders are on for this device.",
};

function PushControl() {
  const toast = useToast();
  const [override, setOverride] = useState<PushState | null>(null);
  const state = useQuery({ queryKey: ["push-state"], queryFn: currentPushState, staleTime: 0 });
  const toggle = useMutation({
    mutationFn: (current: PushState) => (current === "on" ? disablePush() : enablePush()),
    onSuccess: setOverride,
    onError: (caught) => toast(errorMessage(caught), "error"),
  });
  if (state.isPending) return <p role="status">Checking…</p>;
  const current = override ?? state.data ?? "unsupported";
  return (
    <div className="space-y-3">
      <p className="max-w-prose">{PUSH_COPY[current]}</p>
      {(current === "on" || current === "off") && (
        <Button variant={current === "on" ? "secondary" : "primary"} loading={toggle.isPending} onClick={() => toggle.mutate(current)}>
          {current === "on" ? "Turn off reminders" : "Turn on reminders"}
        </Button>
      )}
    </div>
  );
}

const THEME_OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: "system", label: "Match device" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/** Saved in this browser only. */
function AppearanceControl() {
  const [choice, setChoice] = useTheme();
  return (
    <fieldset>
      <legend className="sr-only">Theme</legend>
      <div className="grid grid-cols-3 gap-1 rounded-full bg-muted p-1">
        {THEME_OPTIONS.map((option) => (
          <label
            key={option.value}
            className={`flex min-h-10 cursor-pointer items-center justify-center rounded-full px-2 text-center text-sm font-medium has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
              choice === option.value ? "bg-accent-fill text-on-accent" : "text-ink-soft hover:text-ink"
            }`}
          >
            <input
              type="radio"
              name="theme"
              value={option.value}
              checked={choice === option.value}
              onChange={() => setChoice(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function MePage() {
  const me = useMe();
  const signOut = useSignOut();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const leave = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate("/login", { replace: true });
    } finally {
      setSigningOut(false);
    }
  };
  if (!me.data) return null;
  const user = me.data;
  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
  return (
    <div>
      <PageBand compact>
        <div className="flex items-center gap-4">
          <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-accent-soft text-lg font-bold text-accent">
            {initials}
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold [font-stretch:100%] sm:text-3xl md:text-4xl">{user.name}</h1>
            <p className="truncate text-ink-soft">
              {user.email}
              {user.sport && ` · ${user.sport}`}
            </p>
          </div>
        </div>
      </PageBand>
      <Surface className="min-h-[calc(100dvh-14rem)]">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
          <Panel id="settings-heading" title="Study settings">
            <SettingsForm user={user} />
          </Panel>
          <div className="space-y-6">
            <Panel id="appearance-heading" title="Appearance">
              <AppearanceControl />
            </Panel>
            <Panel id="push-heading" title="Reminders on this device">
              <PushControl />
            </Panel>
            <Panel id="account-heading" title="Account">
              <p className="mb-3 break-words text-sm text-ink-soft">Signed in as {user.email}</p>
              <Button variant="danger" loading={signingOut} onClick={() => void leave()}>
                Sign out
              </Button>
              <div className="mt-5 space-y-5 border-t border-line pt-5">
                <ChangePassword />
                <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
                  {/* A plain link: the browser saves the file the server marks as an attachment. */}
                  <a href="/api/auth/me/export" download className={buttonClass("secondary")}>
                    Download my data
                  </a>
                  <DeleteAccount />
                </div>
              </div>
            </Panel>
          </div>
        </div>
      </Surface>
    </div>
  );
}
