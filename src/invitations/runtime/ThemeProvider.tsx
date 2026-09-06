import type { CSSProperties, ReactNode } from "react";
import type { InvitationTheme } from "./theme";
import type { RuntimeThemeOverrides } from "./types";

export function ThemeProvider({
  theme,
  overrides,
  children,
}: {
  theme: InvitationTheme;
  overrides?: RuntimeThemeOverrides;
  children: ReactNode;
}) {
  const variables = {
    "--inv-bg": overrides?.background ?? theme.colors.background,
    "--inv-surface": overrides?.surface ?? theme.colors.surface,
    "--inv-text": overrides?.text ?? theme.colors.text,
    "--inv-muted": overrides?.muted ?? theme.colors.muted,
    "--inv-primary": overrides?.primary ?? theme.colors.primary,
    "--inv-accent": overrides?.accent ?? theme.colors.accent,
    "--inv-font-body": overrides?.body ?? theme.typography.body,
    "--inv-font-display": overrides?.display ?? theme.typography.display,
    "--inv-font-script": overrides?.script ?? theme.typography.script,
  } as CSSProperties;

  return (
    <div className={theme.className} style={variables} data-invitation-theme={theme.className}>
      {theme.typography.stylesheetUrl ? (
        <link rel="stylesheet" href={theme.typography.stylesheetUrl} />
      ) : null}
      {children}
    </div>
  );
}
