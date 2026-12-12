"use client";

import { useEffect, useState, useTransition } from "react";
import { LogOut } from "lucide-react";
import { addAllowedEmail, setEmailActive, signOut, updateSetting } from "@/lib/actions";
import type { AllowedEmailRow, Settings } from "@/lib/types";
import { Card, btn, field } from "./ui";

function Toggle({ on, label, hint, onChange, disabled }: { on: boolean; label: string; hint: string; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex items-center gap-4 py-3.5">
      <div className="flex-1"><p className="font-semibold">{label}</p><p className="text-sm text-muted mt-0.5">{hint}</p></div>
      <button role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
        className={`relative h-8 w-14 rounded-full transition shrink-0 ${on ? "bg-accent" : "bg-line"} disabled:opacity-50`}>
        <span className={`absolute top-1 size-6 rounded-full bg-white shadow transition-all ${on ? "left-7" : "left-1"}`} />
      </button>
    </div>
  );
}

export function SettingsPanels({ settings, allowed, me, readOnly }: { settings: Settings; allowed: AllowedEmailRow[]; me: string; readOnly: boolean }) {
  const [s, setS] = useState(settings);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  // Confirmations fade on their own.
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 4000); return () => clearTimeout(t); }, [msg]);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const save = (key: keyof Settings, value: unknown) => start(async () => { const r = await updateSetting(key, value); setMsg(r.ok ? "Saved." : r.error ?? "Couldn't save."); });
  const sum = s.feed_mix_goals.Speaker + s.feed_mix_goals.Brand + s.feed_mix_goals.Inspiration;

  return (
    <div className="space-y-6">
      {msg && <p role="status" className="rounded-xl bg-accent-soft px-4 py-2.5 text-sm text-accent font-medium">{msg}</p>}

      <Card className="p-5">
        <h2 className="display text-xl font-semibold mb-1">Feed mix</h2>
        <p className="text-sm text-muted mb-4">The share of feed posts for each kind of content. Goals should add to 100.</p>
        <div className="grid grid-cols-3 gap-3">
          {(["Speaker", "Brand", "Inspiration"] as const).map((k) => (
            <label key={k} className="block"><span className="label">{k} %</span>
              <input type="number" min={0} max={100} inputMode="numeric" value={s.feed_mix_goals[k]} disabled={readOnly}
                onChange={(e) => setS({ ...s, feed_mix_goals: { ...s.feed_mix_goals, [k]: Number(e.target.value) } })} className={field} /></label>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-3">
          <button disabled={pending || sum !== 100 || readOnly} onClick={() => save("feed_mix_goals", s.feed_mix_goals)} className={btn.ink}>Save goals</button>
          <span className={`text-sm ${sum === 100 ? "text-muted" : "text-hot font-semibold"}`}>Total {sum}%</span>
        </div>
        <div className="mt-3 divide-y divide-line border-t border-line">
          <Toggle on={s.include_stories_in_mix} disabled={readOnly || pending} label="Count Stories in the mix" hint="Off: only feed posts count. On: Stories count too, which lifts Brand when organic posts move to Stories." onChange={(v) => { setS({ ...s, include_stories_in_mix: v }); save("include_stories_in_mix", v); }} />
          <Toggle on={s.story_rule_enabled} disabled={readOnly || pending} label="Move organic posts to Stories on spotlight days" hint="Keeps the feed on the cast member. Posts return to the feed if the spotlight post moves." onChange={(v) => { setS({ ...s, story_rule_enabled: v }); save("story_rule_enabled", v); }} />
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="display text-xl font-semibold mb-1">Standing tags</h2>
        <p className="text-sm text-muted mb-3">Your team tags, such as @reece. Posts offer them as one-click chips. They are a suggestion and never block an approval. Separate with commas.</p>
        <input value={s.standing_tags.join(", ")} disabled={readOnly} onChange={(e) => setS({ ...s, standing_tags: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} placeholder="@reece, @jared, @justin" className={field} />
        <button disabled={pending || readOnly} onClick={() => save("standing_tags", s.standing_tags)} className={`${btn.ink} mt-3`}>Save tags</button>
      </Card>

      <Card className="p-5">
        <h2 className="display text-xl font-semibold mb-1">Default posting times</h2>
        <p className="text-sm text-muted mb-4">Central time. New posts start at these times.</p>
        <div className="grid grid-cols-2 gap-3">
          {(["feed", "story", "youtube", "reshare"] as const).map((k) => (
            <label key={k} className="block"><span className="label">{k}</span>
              <input type="time" value={s.default_times[k]} disabled={readOnly} onChange={(e) => setS({ ...s, default_times: { ...s.default_times, [k]: e.target.value } })} className={field} /></label>
          ))}
        </div>
        <button disabled={pending || readOnly} onClick={() => save("default_times", s.default_times)} className={`${btn.ink} mt-3`}>Save times</button>
      </Card>

      <Card className="p-5">
        <h2 className="display text-xl font-semibold mb-1">Team</h2>
        <p className="text-sm text-muted mb-4">Everyone here signs in with Google and can do everything. Add the email they use for Google.</p>
        <ul className="divide-y divide-line mb-4">
          {allowed.map((a) => (
            <li key={a.email} className="flex items-center gap-3 py-3">
              <span className="grid size-10 place-items-center rounded-full bg-accent-soft text-accent font-semibold">{(a.display_name ?? a.email)[0].toUpperCase()}</span>
              <div className="min-w-0 flex-1"><p className="font-semibold truncate">{a.display_name ?? a.email}{a.email === me && <span className="ml-2 text-xs font-medium text-muted">you</span>}</p><p className="text-sm text-muted truncate">{a.email}</p></div>
              {a.email !== me && !readOnly && <button className={btn.small} onClick={() => start(async () => { const r = await setEmailActive(a.email, !a.active); setMsg(r.ok ? "Updated." : r.error ?? ""); })}>{a.active ? "Remove" : "Restore"}</button>}
              {!a.active && <span className="text-xs text-hot font-semibold">off</span>}
            </li>
          ))}
        </ul>
        <form className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await addAllowedEmail(email, name); setMsg(r.ok ? "Added." : r.error ?? ""); if (r.ok) { setEmail(""); setName(""); } }); }}>
          <input type="text" aria-label="Name" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} className={field} />
          <input type="email" aria-label="Email" required placeholder="name@email.com" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
          <button disabled={pending || readOnly} className={btn.primary}>Add</button>
        </form>
      </Card>

      <form action={signOut}><button className={btn.ghost}><LogOut size={16} /> Sign out</button></form>
    </div>
  );
}
