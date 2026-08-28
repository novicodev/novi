"use client";

import { useEditorStore } from "@/stores/editorStore";
import { CONTROL_BEHAVIOR } from "@/lib/editor/controls";
import { resolveSelectOptions } from "@/lib/editor/fieldValues";
import type { FieldDefinition } from "@/lib/editor/definitions";
import type { InvitationConfig } from "@/lib/validation/invitation";

/**
 * DefinitionField — the ONE generic field component (design decision 4).
 *
 * Rendered for every FieldDefinition of the generated editor model. It is the
 * only component that switches on control type, and the switch covers RENDERING
 * only (which input element to show): value display and commit semantics live
 * in the pure CONTROL_BEHAVIOR table (src/lib/editor/controls.ts), so all
 * branching is testable in the hermetic node-env suite.
 *
 * Controlled-input-on-Zustand (status quo — design decision 1): every change
 * commits through updateSection with the field's dot-path target, and the
 * preview re-renders from the same store without a request.
 */

const inputClass =
  "rounded-md border px-3 py-2 text-sm bg-white dark:bg-zinc-900 dark:border-zinc-700 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 dark:focus:ring-white/10";

const colorInputClass = "h-10 w-full cursor-pointer rounded border dark:border-zinc-700";

type Props = {
  field: FieldDefinition;
  config: InvitationConfig;
};

export function DefinitionField({ field, config }: Props) {
  const updateSection = useEditorStore((s) => s.updateSection);
  const updateRootValue = useEditorStore((s) => s.updateRootValue);
  const behavior = CONTROL_BEHAVIOR[field.control];
  const value = behavior.resolve(config, field);

  function commit(raw: string | boolean) {
    const committed = behavior.commit(field, raw);
    // Bare root scalars (RootScalarPath — musicUrl) are written via
    // updateRootValue: updateSection shallow-merges OBJECT sections and would
    // corrupt a string leaf. Section-key fields keep the shallow-merge below.
    if (field.path.indexOf(".") === -1) {
      updateRootValue(field.path as keyof InvitationConfig, committed);
      return;
    }
    // field.path is schema-derived at the data site (FieldPath types make dead
    // keys fail tsc where fields are DECLARED), so the runtime split is valid
    // by construction; the local widening keeps this generic component typed.
    const dot = field.path.indexOf(".");
    const section = field.path.slice(0, dot) as keyof InvitationConfig;
    const key = field.path.slice(dot + 1);
    (updateSection as (
      section: keyof InvitationConfig,
      partial: Record<string, string | boolean | null>
    ) => void)(section, { [key]: committed });
  }

  // Toggle renders as an inline checkbox + label text (hand-written markup
  // preserved; Spanish labels are the e2e compatibility contract).
  if (field.control === "toggle") {
    return (
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={value === true}
          onChange={(e) => commit(e.target.checked)}
        />
        {field.label}
      </label>
    );
  }

  // Select renders as a string-enum dropdown (control:"select" — machinery
  // only in Opción A, zero field instances). Options come from the pure
  // resolveSelectOptions helper; the empty option covers the nullable
  // cleared state and commits "" → null via the shared commit semantics.
  if (field.control === "select") {
    const { options, value: selectValue } = resolveSelectOptions(field, config);
    return (
      <label className="flex flex-col gap-1">
        <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
          {field.label}
        </span>
        <select
          className={inputClass}
          value={selectValue}
          onChange={(e) => commit(e.target.value)}
        >
          {field.nullable ? (
            <option value="">{field.placeholder ?? "—"}</option>
          ) : null}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {field.help ? (
          <span className="text-xs text-zinc-400">{field.help}</span>
        ) : null}
      </label>
    );
  }

  const isColor = field.control === "color";

  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
        {field.label}
      </span>
      {field.control === "textarea" ? (
        <textarea
          className={inputClass}
          rows={3}
          value={String(value)}
          onChange={(e) => commit(e.target.value)}
          placeholder={field.placeholder}
        />
      ) : (
        <input
          type={behavior.inputType}
          className={isColor ? colorInputClass : inputClass}
          value={String(value)}
          onChange={(e) => commit(e.target.value)}
          placeholder={field.placeholder}
        />
      )}
      {field.help ? (
        <span className="text-xs text-zinc-400">{field.help}</span>
      ) : null}
    </label>
  );
}

export { inputClass };
