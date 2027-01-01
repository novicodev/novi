import { notFound } from "next/navigation";
import { FormPreview } from "./preview";

/** The form of a wedding with Azahar, which is the only one that asks for the figures. In local development only: in a build the form asks the server. */
export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <FormPreview />;
}
