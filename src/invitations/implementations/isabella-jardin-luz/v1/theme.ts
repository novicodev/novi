import type { InvitationTheme } from "@/invitations/runtime/theme";

export const isabellaTheme: InvitationTheme = {
  className: "invitation-isabella-jardin-luz-v1",
  colors: { background: "#fbf8f1", surface: "#fffdf8", text: "#332d35", muted: "#766b72", primary: "#7d5361", accent: "#c89a62" },
  typography: {
    body: "'DM Sans', sans-serif", display: "'Playfair Display', Georgia, serif", script: "'Parisienne', cursive",
    stylesheetUrl: "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=Parisienne&family=Playfair+Display:ital,wght@0,400;0,500;1,400;1,500&display=swap",
  },
};
