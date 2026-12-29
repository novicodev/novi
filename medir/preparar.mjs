// Añade a la página real de las invitaciones una entrada con datos ficticios, solo para medir.
import fs from "node:fs"; const d = process.argv[2], p = d + "/src/app/[slug]/page.tsx"; let s = fs.readFileSync(p, "utf8");
s = s.replace('import { notFound } from "next/navigation";', 'import { notFound } from "next/navigation";\nimport { medir } from "@/lib/medir-datos";');
const a = "  // Blocklist check FIRST"; if (!s.includes(a)) throw 1;
s = s.replace(a, '  if (slug.startsWith("medir-")) return <InvitationRuntime data={medir(slug.slice(6)) as never} />;\n' + a);
fs.writeFileSync(p, s); fs.copyFileSync(new URL("./medir-datos.ts", import.meta.url), d + "/src/lib/medir-datos.ts");
const c = d + "/next.config.ts"; fs.writeFileSync(c, fs.readFileSync(c, "utf8").replace("const nextConfig: NextConfig = {", "$&\n  typescript: { ignoreBuildErrors: true },"));
