set -u
case "$T" in
lint|typecheck|test) mkdir -p /tmp/m; mv carga.mjs carrera.mjs arte.mjs lib.mjs ver.mjs imagenes.mjs /tmp/m/; pnpm $T > /tmp/l 2>&1; r=$?; grep -aE "FAIL|Tests|Test Files|Error|error|Expected|Received|warning|^\s+[-+] " /tmp/l | head -90 | sed 's/^/# /'; exit $r ;;
build) (pnpm build && pnpm test:runtime-bundle) > /tmp/l 2>&1; r=$?; tail -25 /tmp/l | sed 's/^/# /'; exit $r ;;
integracion|olivo|pedido*|solicitud|catalogo)
  supabase start > /tmp/sb.log 2>&1 || { supabase stop --no-backup > /dev/null 2>&1; sleep 8; supabase start > /tmp/sb.log 2>&1; } || { tail -40 /tmp/sb.log | sed 's/^/# /'; exit 1; }
  supabase status -o env > /tmp/sb.env; v() { grep "^$1=" /tmp/sb.env | cut -d= -f2- | tr -d '"'; }
  sed -e "s|^SUPABASE_ANON_KEY=.*|SUPABASE_ANON_KEY=$(v ANON_KEY)|" -e "s|^SUPABASE_SERVICE_ROLE_KEY=.*|SUPABASE_SERVICE_ROLE_KEY=$(v SERVICE_ROLE_KEY)|" -e "s|^SUPABASE_SECRET_KEY=.*|SUPABASE_SECRET_KEY=$(v SERVICE_ROLE_KEY)|" -e "s|^NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=.*|NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$(v ANON_KEY)|" .env.test.local.example > .env.test.local
  pnpm seed:admin > /tmp/seed 2>&1 || tail -20 /tmp/seed
  if [ "$T" = integracion ]; then pnpm test:integration commercial-delivery simplified-production > /tmp/l 2>&1; r=$?
  else pnpm exec playwright install chromium > /dev/null 2>&1; case $T in pedido*) E=$SLUG-order; REP=--repeat-each=6;; olivo) E=olivo-order;; solicitud) E=request-whatsapp-handoff;; *) E=catalog-filters;; esac
    pnpm exec playwright test $E --retries=0 ${REP:-} > /tmp/l 2>&1; r=$?; fi
  grep -aE "✓|✘|×|ok |FAIL|passed|failed|Tests|Error|Expected|Received|DIAG|waiting for|> +[0-9]+ \|" /tmp/l | head -90 | sed 's/^/# /'; [ -d test-results ] && node imagenes.mjs; exit $r ;;
*)
  export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=prueba SUPABASE_SECRET_KEY=prueba NEXT_PUBLIC_WHATSAPP_NUMBER=573000000000
  command -v ffmpeg > /dev/null || (sudo apt-get update && sudo apt-get install -y ffmpeg) > /dev/null 2>&1
  pnpm build > /tmp/b.log 2>&1 || { tail -40 /tmp/b.log | sed 's/^/# /'; exit 1; }
  pnpm exec next start -p 3000 > /tmp/s.log 2>&1 & sleep 5
  if [ "$T" = ver ] || [ "$T" = carga ] || [ "$T" = carrera ]; then node $T.mjs $SLUG; else node arte.mjs $T $SLUG "$RUTA"; fi ;;
esac
