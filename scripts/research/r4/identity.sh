#!/usr/bin/env bash
set -euo pipefail

: "${R4_EVIDENCE:?R4_EVIDENCE required}"
: "${EXPECTED_HEAD:?EXPECTED_HEAD required}"
: "${GITHUB_WORKFLOW_REF:?workflow ref required}"
: "${GITHUB_WORKFLOW_SHA:?workflow sha required}"
: "${GITHUB_RUN_ID:?run ID required}"
: "${GITHUB_RUN_ATTEMPT:?attempt required}"
[[ $EXPECTED_HEAD =~ ^[0-9a-f]{40}$ &&
   $GITHUB_WORKFLOW_SHA =~ ^[0-9a-f]{40}$ &&
   $GITHUB_RUN_ID =~ ^[1-9][0-9]*$ && $GITHUB_RUN_ATTEMPT =~ ^[1-9][0-9]*$ ]]
head=$(git rev-parse --verify HEAD)
tree=$(git rev-parse --verify 'HEAD^{tree}')
[[ $head == "$EXPECTED_HEAD" && $tree =~ ^[0-9a-f]{40}$ ]]
[[ -z "$(git status --porcelain --untracked-files=no)" ]]
mkdir -p "$R4_EVIDENCE"
identity=$(mktemp "$R4_EVIDENCE/identity.XXXXXX")
trap 'rm -f "$identity"' EXIT
{
  printf '%s\n' "$head" "$tree" "$GITHUB_WORKFLOW_REF" "$GITHUB_WORKFLOW_SHA" "$GITHUB_RUN_ID" "$GITHUB_RUN_ATTEMPT"
  cat /etc/os-release
  node --version
} > "$identity"
mv "$identity" "$R4_EVIDENCE/identity.txt"
cat "$R4_EVIDENCE/identity.txt"
