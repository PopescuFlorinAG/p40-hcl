#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: bash scripts/smoke.sh <LIVE_URL>"
  exit 1
fi

BASE_URL="${1%/}"
FAILED=0

check_status() {
  local label="$1"
  local expected="$2"
  local url="$3"
  local actual
  actual=$(curl -sS -o /dev/null -w "%{http_code}" "$url" || echo "000")
  if [ "$actual" = "$expected" ]; then
    echo "PASS | $label -> HTTP $actual"
  else
    echo "FAIL | $label -> expected HTTP $expected, got HTTP $actual"
    FAILED=1
  fi
}

check_login() {
  local email="$1"
  local password="$2"
  local cookie_file
  cookie_file=$(mktemp)

  local login_code
  login_code=$(curl -sS -c "$cookie_file" -o /dev/null -w "%{http_code}" \
    -X POST "$BASE_URL/api/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$email\",\"password\":\"$password\"}" || echo "000")

  if [ "$login_code" = "200" ]; then
    local me_code
    me_code=$(curl -sS -b "$cookie_file" -o /dev/null -w "%{http_code}" "$BASE_URL/api/me" || echo "000")
    if [ "$me_code" = "200" ]; then
      echo "PASS | Login & /api/me ($email) -> HTTP 200"
    else
      echo "FAIL | /api/me after login ($email) -> HTTP $me_code"
      FAILED=1
    fi
  else
    echo "FAIL | Login ($email) -> expected HTTP 200, got HTTP $login_code"
    FAILED=1
  fi

  rm -f "$cookie_file"
}

check_status "GET /health" "200" "$BASE_URL/health"
check_status "GET /login" "200" "$BASE_URL/login"
check_status "GET /api/me (unauthenticated)" "401" "$BASE_URL/api/me"
check_status "GET /api/admin/overview (unauthenticated)" "401" "$BASE_URL/api/admin/overview"

check_login "admin@hcl.local" "${SEED_ADMIN_PASSWORD:-AdminPass123!}"
check_login "curator@hcl.local" "${SEED_CURATOR_PASSWORD:-CuratorPass123!}"
check_login "abonat@hcl.local" "${SEED_ABONAT_PASSWORD:-AbonatPass123!}"

if [ "$FAILED" -ne 0 ]; then
  echo "SMOKE CHECK FAILED"
  exit 1
fi

echo "ALL SMOKE CHECKS PASSED"
