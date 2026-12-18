import "server-only";
import { defineBuild } from "../../defineTemplate";
import { compileInvitationConfigV1, type CompileInvitationConfigV1Input } from "./compile";

export const sharedRuntimeV1Build = defineBuild({
  accepts: (sources): sources is CompileInvitationConfigV1Input => typeof sources === "object" && sources !== null && "brief" in sources,
  compile: compileInvitationConfigV1,
});
