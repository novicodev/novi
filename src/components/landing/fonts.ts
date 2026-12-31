import { Fraunces } from "next/font/google";

/** Brand display face. Loaded only by the public pages that use it, never by invitations. */
export const fraunces = Fraunces({
  variable: "--font-fraunces",
  style: ["normal", "italic"],
  axes: ["opsz"],
  subsets: ["latin"],
  display: "swap",
});
