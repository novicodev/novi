set -u
case "$1" in
portadas)
  export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=prueba SUPABASE_SECRET_KEY=prueba NEXT_PUBLIC_WHATSAPP_NUMBER=573000000000
  pnpm build > /tmp/build.log 2>&1 || { tail -60 /tmp/build.log | sed 's/^/# /'; exit 1; }
  pnpm exec next start -p 3000 > /tmp/start.log 2>&1 & sleep 4
  node portadas.mjs ;;
arte)
  export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=prueba SUPABASE_SECRET_KEY=prueba NEXT_PUBLIC_WHATSAPP_NUMBER=573000000000
  pnpm build > /tmp/build.log 2>&1 || { tail -60 /tmp/build.log | sed 's/^/# /'; exit 1; }
  pnpm exec next start -p 3000 > /tmp/start.log 2>&1 & sleep 4
  node clips.mjs ;;
capturas)
  export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=prueba SUPABASE_SECRET_KEY=prueba NEXT_PUBLIC_WHATSAPP_NUMBER=573000000000
  pnpm build > /tmp/build.log 2>&1 || { tail -60 /tmp/build.log | sed 's/^/# /'; exit 1; }
  pnpm exec next start -p 3000 > /tmp/start.log 2>&1 & sleep 4
  node capturas.mjs ;;
simple)
  pnpm exec playwright install chromium > /dev/null 2>&1
  pnpm exec playwright test e2e/simple-production.spec.ts e2e/base-addons-request.spec.ts e2e/admin-order-scope.spec.ts --retries=0 > /tmp/e.log 2>&1; r=$?
  grep -aE "✓|✘|ok |passed|failed|Error|Expected|Received|expect" /tmp/e.log | head -80 | sed 's/^/# /'; exit $r ;;
demos)
  export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=prueba SUPABASE_SECRET_KEY=prueba NEXT_PUBLIC_WHATSAPP_NUMBER=573000000000
  pnpm build > /tmp/build.log 2>&1 || { tail -60 /tmp/build.log | sed "s/^/# /"; exit 1; }
  pnpm exec next start -p 3000 > /tmp/start.log 2>&1 & sleep 4
  for s in hilo-azul vitral jardin-de-papel dalia-coral; do node demos.mjs $s > /tmp/d-$s.txt 2>&1 & done; wait %2 %3 %4 %5; cat /tmp/d-*.txt ;;
unidad) pnpm lint 2>&1 | tail -15 | sed "s/^/# /"; pnpm typecheck 2>&1 | tail -15 | sed "s/^/# /"; pnpm test 2>&1 | grep -aE "FAIL|Tests|Test Files|Error:" | head -40 | sed "s/^/# /" ;;
integracion)
  pnpm test:integration > /tmp/i.log 2>&1; r=$?
  grep -aE "✗|×|FAIL|Tests|Test Files|AssertionError|Error:" /tmp/i.log | head -80 | sed 's/^/# /'; exit $r ;;
recorrido)
  pnpm exec playwright install chromium > /dev/null 2>&1
  pnpm exec playwright test e2e/catalog-filters.spec.ts e2e/request-whatsapp-handoff.spec.ts e2e/request-design-handoff.spec.ts --retries=0 > /tmp/e.log 2>&1; r=$?
  grep -aE "✓|✘|ok |passed|failed|Error|Expected|Received|expect" /tmp/e.log | head -120 | sed 's/^/# /'
  node imagenes.mjs test-results docs/screenshots/issue-341; exit $r ;;
esac
