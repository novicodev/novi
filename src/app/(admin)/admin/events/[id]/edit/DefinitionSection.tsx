"use client";

import type { InvitationConfig } from "@/lib/validation/invitation";
import type { EditorFieldPanel } from "@/lib/editor/generateEditorModel";
import { DefinitionField } from "./DefinitionField";

/**
 * DefinitionSection — renders ONE generated fields panel (spec:
 * schema-driven-editor). The panel model arrives from buildEditorModel; this
 * component contains no per-field JSX: every control is a DefinitionField
 * driven by its FieldDefinition. Bespoke panels never pass through here —
 * the wrapper resolves them via BESPOKE_PANELS.
 */

export function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border bg-white p-4 dark:bg-zinc-950 dark:border-zinc-800">
      <h3 className="mb-3 text-sm font-semibold tracking-tight">{title}</h3>
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  );
}

export function DefinitionSection({
  panel,
  config,
}: {
  panel: EditorFieldPanel;
  config: InvitationConfig;
}) {
  return (
    <SectionCard title={panel.label}>
      {panel.fields.map((field) => (
        <DefinitionField key={field.path} field={field} config={config} />
      ))}
    </SectionCard>
  );
}
