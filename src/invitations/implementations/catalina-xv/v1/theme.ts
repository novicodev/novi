import type { InvitationTheme } from "@/invitations/runtime/theme";

export const catalinaTheme: InvitationTheme = {
  className: "invitation-catalina-xv-v1",
  colors: {
    background: "#f5eee9",
    surface: "#fff8f2",
    text: "#4a2d3a",
    muted: "#8a6a6e",
    primary: "#b87f8d",
    accent: "#e5c39a",
  },
  typography: {
    body: "'DM Sans', sans-serif",
    display: "'Playfair Display', Georgia, serif",
    script: "'Parisienne', cursive",
    stylesheetUrl:
      "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500&family=Parisienne&family=Playfair+Display:ital,wght@0,400;0,500;1,400;1,500&display=swap",
  },
};
