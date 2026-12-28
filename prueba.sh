set -u
filtra() { grep -aE "✓|✘|×|ok |FAIL|passed|failed|flaky|Tests|Test Files|Error|Expected|Received|waiting for|> +[0-9]+ \|" "$1" | head -${2:-120} | sed 's/^/# /'; }
case "$1" in
unidad) pnpm lint 2>&1 | tail -25 | sed "s/^/# /"; pnpm typecheck 2>&1 | tail -25 | sed "s/^/# /"; pnpm test > /tmp/u.log 2>&1; r=$?; filtra /tmp/u.log 80; exit $r ;;
integracion) pnpm test:integration > /tmp/i.log 2>&1; r=$?; filtra /tmp/i.log 80; exit $r ;;
recorrido-a|recorrido-b|recorrido-c)
  [ "$1" = recorrido-a ] && C="request-design-handoff catalog-filters base-addons-request design-eligibility advertising-consent"
  [ "$1" = recorrido-b ] && C="production-onboarding simple-production-pilot first-communion gallery-uploads request-whatsapp-handoff"
  [ "$1" = recorrido-c ] && C="wedding-onboarding project-client-information admin-correct-project-event"
  pnpm exec playwright install chromium > /dev/null 2>&1
  pnpm exec playwright test $C --retries=0 > /tmp/e.log 2>&1; r=$?
  filtra /tmp/e.log 200; node imagenes.mjs test-results; exit $r ;;
base-recorrido)
  git fetch -q --depth 1 origin main; rm -rf ./src ./e2e ./tests; git checkout -q FETCH_HEAD -- src e2e tests; git clean -fdq src e2e tests
  pnpm exec playwright install chromium > /dev/null 2>&1
  pnpm exec playwright test ${CASOS:-advertising-consent} --retries=0 > /tmp/e.log 2>&1; r=$?
  filtra /tmp/e.log 200; exit $r ;;
antes|despues)
  if [ "$1" = antes ]; then cp e2e/capturas.spec.ts /tmp/; git fetch -q --depth 1 origin main; rm -rf ./src ./e2e ./tests; git checkout -q FETCH_HEAD -- src e2e tests; cp /tmp/capturas.spec.ts e2e/; fi
  pnpm exec playwright install chromium > /dev/null 2>&1
  pnpm exec playwright test capturas --retries=0 > /tmp/e.log 2>&1; r=$?
  filtra /tmp/e.log 60; node imagenes.mjs capturas; exit $r ;;
esac
