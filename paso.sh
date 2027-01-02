pnpm exec playwright install --with-deps chromium > /tmp/pw.log 2>&1
pnpm exec playwright test e2e/advertising-consent.spec.ts --retries=0 2>&1 | tail -60; exit ${PIPESTATUS[0]}
