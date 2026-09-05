import type { CSSProperties, ReactNode } from "react";
import type { InvitationTheme } from "./theme";

export function ThemeProvider({
  theme,
  children,
}: {
  theme: InvitationTheme;
  children: ReactNode;
}) {
  const variables = {
    "--inv-bg": theme.colors.background,
    "--inv-surface": theme.colors.surface,
    "--inv-text": theme.colors.text,
    "--inv-muted": theme.colors.muted,
    "--inv-primary": theme.colors.primary,
    "--inv-accent": theme.colors.accent,
    "--inv-font-body": theme.typography.body,
    "--inv-font-display": theme.typography.display,
    "--inv-font-script": theme.typography.script,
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
