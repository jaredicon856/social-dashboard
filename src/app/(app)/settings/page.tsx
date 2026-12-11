import { loadWorkspace } from "@/lib/data";
import { SettingsPanels } from "@/components/SettingsPanels";
import { PasswordPanel } from "@/components/PasswordPanel";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const w = await loadWorkspace();
  return (
    <>
      <PageHeader help="settings" title="Settings" sub="Team access, the feed mix and default times." />
      <SettingsPanels settings={w.settings} allowed={w.allowed} me={w.user.email} readOnly={w.readOnly} />
      <PasswordPanel readOnly={w.readOnly} />
    </>
  );
}
