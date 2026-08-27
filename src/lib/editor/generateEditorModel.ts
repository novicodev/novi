import type { ComponentDefinition, FieldDefinition } from "@/lib/editor/definitions";

/**
 * Editor model generation (spec: schema-driven-editor — Definition-Driven
 * Tabs and Controls). A pure function over the template's definition data:
 * ComponentDefinitions are grouped by `tab.id` in first-appearance order so
 * tab order and labels derive entirely from definitions — the editor renders
 * this model with zero template-id literals (registration-economy scenario).
 */

export type EditorFieldPanel = {
  kind: "fields";
  sectionId: string;
  label: string;
  fields: FieldDefinition[];
};

export type EditorBespokePanel = {
  kind: "bespoke";
  sectionId: string;
  label: string;
  bespokeId: string;
};

export type EditorPanelModel = EditorFieldPanel | EditorBespokePanel;

export type EditorTabModel = {
  id: string;
  label: string;
  panels: EditorPanelModel[];
};

export function buildEditorModel(
  defs: readonly ComponentDefinition[]
): EditorTabModel[] {
  const tabs: EditorTabModel[] = [];
  for (const def of defs) {
    let tab = tabs.find((t) => t.id === def.tab.id);
    if (!tab) {
      tab = { id: def.tab.id, label: def.tab.label, panels: [] };
      tabs.push(tab);
    }
    tab.panels.push(
      def.panel.kind === "fields"
        ? {
            kind: "fields",
            sectionId: def.sectionId,
            label: def.label,
            fields: [...def.panel.fields],
          }
        : {
            kind: "bespoke",
            sectionId: def.sectionId,
            label: def.label,
            bespokeId: def.panel.bespokeId,
          }
    );
  }
  return tabs;
}
