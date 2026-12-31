#!/bin/sh
# Ignored Build Step for the Astro demo projects in demos/ (issue #394).
# Vercel runs it from the demo's root directory: exit 0 skips the deployment,
# exit 1 builds it.
#
# - Previews (PRs and branches) never build: each demo used to deploy on every
#   push of every PR and exhausted the 100 deploys/day of the free plan.
# - Production builds only when this demo's folder changed since the last
#   successful deployment. If that cannot be checked, it builds to be safe.

if [ "${VERCEL_ENV:-}" != "production" ]; then
  echo "Demo: preview deployment skipped."
  exit 0
fi

if [ -n "${VERCEL_GIT_PREVIOUS_SHA:-}" ] \
  && git cat-file -e "${VERCEL_GIT_PREVIOUS_SHA}^{commit}" 2>/dev/null \
  && git diff --quiet "${VERCEL_GIT_PREVIOUS_SHA}" HEAD -- .; then
  echo "Demo: no changes since the last deployment, skipped."
  exit 0
fi

echo "Demo: building production."
exit 1
