import { loadWorkspace } from "@/lib/data";
import { SettingsPanels } from "@/components/SettingsPanels";
import { PasswordPanel } from "@/components/PasswordPanel";
import { LabelsPanel } from "@/components/LabelsPanel";
import { ContentTypePanel } from "@/components/ContentTypePanel";
import { HashtagPanel } from "@/components/HashtagPanel";
import { ActivityLog } from "@/components/ActivityLog";
import { PageHeader } from "@/components/ui";
import { FIXTURES } from "@/lib/fixtures-flag";
import { createClient } from "@/lib/supabase/server";
import type { EditLogRow } from "@/lib/types";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const w = await loadWorkspace();
  const log = FIXTURES ? [] : ((await (await createClient()).from("social_edit_log").select("*").order("id", { ascending: false }).limit(80)).data ?? []) as EditLogRow[];
  const postIds = [...new Set(log.filter((e) => (e.entity === "post" || e.entity === "post file") && e.entity_id).map((e) => e.entity_id as string))];
  const titles = FIXTURES || !postIds.length ? {} : Object.fromEntries(((await (await createClient()).from("social_posts").select("id,title").in("id", postIds)).data ?? []).map((p) => [p.id as string, p.title as string]));
  const usage: Record<string, number> = {};
  for (const x of [...w.posts.map((p) => p.post_type), ...w.steps.map((s) => s.post_type)]) if (x) usage[x] = (usage[x] ?? 0) + 1;
  return (
    <>
      <PageHeader help="settings" title="Settings" sub="Team access, the feed mix, labels, hashtags and the activity log." />
      <SettingsPanels settings={w.settings} allowed={w.allowed} me={w.user.email} readOnly={w.readOnly} />
      <div className="mt-6 space-y-6">
        <HashtagPanel sets={w.hashtagSets} defaultId={w.settings.default_hashtag_set_id} readOnly={w.readOnly} />
        <ContentTypePanel types={w.contentTypes} usage={usage} readOnly={w.readOnly} />
        <LabelsPanel labels={w.settings.labels} readOnly={w.readOnly} />
        <ActivityLog rows={log} titles={titles} people={Object.fromEntries(w.allowed.filter((a) => a.display_name).map((a) => [a.email.toLowerCase(), a.display_name as string]))} />
      </div>
      <PasswordPanel readOnly={w.readOnly} />
    </>
  );
}
