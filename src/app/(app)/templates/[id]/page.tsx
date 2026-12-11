import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { loadWorkspace } from "@/lib/data";
import { TemplateEditor } from "@/components/TemplateEditor";
import { ManageItem } from "@/components/ManageItem";
import { PageHeader } from "@/components/ui";

export default async function TemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const w = await loadWorkspace();
  const t = w.templates.find((x) => x.id === id);
  if (!t) notFound();
  const steps = w.steps.filter((s) => s.template_id === t.id);
  return (
    <>
      <Link href="/templates" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted"><ChevronLeft size={16} /> Templates</Link>
      <PageHeader title={t.name} sub={`${steps.length} steps. Tap a step to edit it.${t.active === false ? " This template is archived." : ""}`} actions={<ManageItem target="template" id={t.id} name={t.name} active={t.active} readOnly={w.readOnly} backTo="/templates" />} />
      <TemplateEditor template={t} steps={steps} readOnly={w.readOnly} />
    </>
  );
}
