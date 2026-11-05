#!/usr/bin/env bash
# Creates labels, milestones and issues 1–9 on the ziel repo, in order, so numbers match branch names.
# Run once from the repo root:  bash scripts/create-issues.sh
set -euo pipefail
R="${REPO:-adityashinde521/ziel}"

existing=$(gh issue list -R "$R" --state all --limit 1 --json number --jq 'length')
if [ "$existing" != "0" ]; then
  echo "Repo already has issues or PRs; numbering would not match branch names. Aborting." >&2
  exit 1
fi

label() { gh label create "$1" -R "$R" --color "$2" --description "$3" --force >/dev/null; }
label "type: feat" 1D76DB "New user-facing capability"
label "type: chore" C5DEF5 "Tooling, config, scaffolding"
label "type: docs" 0075CA "Documentation"
label "type: test" BFD4F2 "Tests and evals"
label "area: plan" FBCA04 "Plan engine and validator"
label "area: today" FBCA04 "Today decision and readiness"
label "area: life-happened" FBCA04 "Plan change, preview, undo"
label "area: fuel" FBCA04 "Fuel planner, recipes, Fueling Lab"
label "area: coach" FBCA04 "Coach chat and model providers"
label "area: safety" B60205 "Safety Guard and output guard"
label "area: privacy" 5319E7 "Sanitizer, transparency log, data control"
label "area: telemetry" 5319E7 "OpenTelemetry and improvement loop"
label "area: build" 0E8A16 "Android build and release"
label "area: slm" 0E8A16 "On-device model"
label "area: pitch" D876E3 "Pitch script and Q&A"
label "priority: p0" B60205 "Needed for the 7 Nov backup demo"
label "priority: p1" FBCA04 "After the demo"

ms() { gh api "repos/$R/milestones" -f title="$1" -f due_on="$2" -f description="$3" >/dev/null || true; }
ms "Backup demo 7 Nov" "2026-11-07T12:00:00Z" "Android backup demo, Claude-backed, mock surfaces labelled"
ms "On-device SLM 18 Dec" "2026-12-18T12:00:00Z" "llama.rn on device, real wearable data"

body() { awk -v n="### $1 ·" 'index($0,n)==1{f=1;next} /^### /{f=0} f' docs/issues/ISSUES.md; }
issue() { # num title labels milestone
  local n; n=$(gh issue create -R "$R" --title "$2" --label "$3" --milestone "$4" --body "$(body "$1")
Branch: \`$5\`" | sed 's#.*/##')
  [ "$n" = "$1" ] || { echo "Expected issue #$1, got #$n" >&2; exit 1; }
  echo "#$n $2"
}
issue 1 "chore: Expo Router foundation, skill contracts, telemetry facade" "type: chore,area: build,priority: p0" "Backup demo 7 Nov" 1-foundation
issue 2 "feat(today): plan engine, onboarding and Today decision card" "type: feat,area: plan,area: today,priority: p0" "Backup demo 7 Nov" 2-plan-onboarding-today
issue 3 "feat(plan): life happened — change preview, apply, undo" "type: feat,area: life-happened,priority: p0" "Backup demo 7 Nov" 3-life-happened
issue 4 "feat(fuel): session fuel, recipes and Fueling Lab" "type: feat,area: fuel,priority: p0" "Backup demo 7 Nov" 4-session-fuel
issue 5 "feat(coach): coach chat, Safety Guard, Claude provider and proxy" "type: feat,area: coach,area: safety,priority: p0" "Backup demo 7 Nov" 5-coach-chat-safety
issue 6 "feat(privacy): sanitizer, transparency log, OpenTelemetry, You screen" "type: feat,area: privacy,area: telemetry,priority: p0" "Backup demo 7 Nov" 6-privacy-telemetry
issue 7 "chore(build): integrate streams and produce Android build via EAS" "type: chore,area: build,priority: p0" "Backup demo 7 Nov" 7-integration-android-build
issue 8 "docs(pitch): 6-minute script for three speakers and jury Q&A" "type: docs,area: pitch,priority: p1" "Backup demo 7 Nov" 8-pitch-script
issue 9 "feat(slm): llama.rn provider, model download, shadow replay, promotion" "type: feat,area: slm,priority: p1" "On-device SLM 18 Dec" 9-on-device-slm
echo "Done."
