set -e
sb() { supabase start -x studio,imgproxy,edge-runtime,logflare,vector,realtime,mailpit,inbucket,postgres-meta > /tmp/sb.log 2>&1; }
# A veces un puerto del equipo de pruebas está ocupado un momento.
sb || { supabase stop --no-backup > /dev/null 2>&1; sleep 10; sb; } || { tail -40 /tmp/sb.log; exit 1; }
cp .env.test.local.example .env.test.local
eval "$(supabase status -o env | grep -E '^(ANON_KEY|SERVICE_ROLE_KEY|PUBLISHABLE_KEY|SECRET_KEY|API_URL)=')"
put() { grep -v "^$1=" .env.test.local > /tmp/e; mv /tmp/e .env.test.local; echo "$1=$2" >> .env.test.local; }
put SUPABASE_ANON_KEY "$ANON_KEY"; put SUPABASE_SERVICE_ROLE_KEY "$SERVICE_ROLE_KEY"; put SUPABASE_SECRET_KEY "$SERVICE_ROLE_KEY"
put NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY "${PUBLISHABLE_KEY:-$ANON_KEY}"; put SUPABASE_URL "$API_URL"; put NEXT_PUBLIC_SUPABASE_URL "$API_URL"
pnpm seed:admin
pnpm exec playwright install chromium > /dev/null
NO_COLOR=1 pnpm exec playwright test ${SPECS:-admin-order-scope base-addons-request design-eligibility readable-event-slugs request-intake request-whatsapp-handoff payments-journey} --workers=2 --retries=0 2>&1 | grep -v '^\s*$' | cut -c1-400 | tail -160
exit ${PIPESTATUS[0]}
