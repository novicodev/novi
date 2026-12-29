m() { sed 's/^/# /'; }
case $D in
  lint) pnpm lint 2>&1 | tail -30 | m; exit ${PIPESTATUS[0]};;
  tipos) pnpm typecheck 2>&1 | tail -30 | m; exit ${PIPESTATUS[0]};;
  unitarias) unset NEXT_PUBLIC_WHATSAPP_NUMBER; NO_COLOR=1 pnpm test > /tmp/t.log 2>&1; r=$?; grep -E "FAIL|AssertionError|Error:|Tests |Test Files|^\s+[-+] " /tmp/t.log | head -80 | m; exit $r;;
esac
[ $D = antes ] && git checkout -q HEAD~2 -- src
pnpm build > /tmp/build.log 2>&1 || { tail -40 /tmp/build.log | m; exit 1; }
pnpm exec next start -p 3000 > /tmp/start.log 2>&1 & sleep 4
if [ $D = e2e ]; then
cat > pw.config.ts <<'C'
import { defineConfig } from "@playwright/test";
export default defineConfig({ testDir: "e2e", testMatch: ["landing-carousel.spec.ts", "smoke.spec.ts", "catalog-filters.spec.ts"], timeout: 45000, retries: 0, workers: 3, fullyParallel: true, reporter: [["list"]], use: { baseURL: "http://localhost:3000", channel: "chrome" } });
C
  NO_COLOR=1 pnpm exec playwright test -c pw.config.ts 2>&1 | grep -vE "^\s*$" | cut -c1-260 | head -120 | m; exit ${PIPESTATUS[0]}
else node fotos.mjs; fi
