export type InvitationTheme = {
  className: string;
  colors: {
    background: string;
    surface: string;
    text: string;
    muted: string;
    primary: string;
    accent: string;
  };
  typography: {
    body: string;
    display: string;
    script: string;
    stylesheetUrl?: string;
  };
};
