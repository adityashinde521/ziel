#!/usr/bin/env bash
# Creates labels, milestones and issues 1–9 on the ziel repo, in order, so numbers match branch names.
# Already run on 5 Nov 2026 (issues 1–9 exist). Kept as a record.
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
issue 1 "Set up the app foundation and skill contracts" "type: chore,area: build,priority: p0" "Backup demo 7 Nov" 1-app-foundation
issue 2 "Build the plan engine, onboarding and Today decision card" "type: feat,area: plan,area: today,priority: p0" "Backup demo 7 Nov" 2-plan-onboarding-today
issue 3 "Let athletes change the plan with preview and undo" "type: feat,area: life-happened,priority: p0" "Backup demo 7 Nov" 3-plan-change-undo
issue 4 "Add session fuel, mock recipes and the Fueling Lab" "type: feat,area: fuel,priority: p0" "Backup demo 7 Nov" 4-session-fuel-lab
issue 5 "Add coach chat with the Safety Guard and Claude provider" "type: feat,area: coach,area: safety,priority: p0" "Backup demo 7 Nov" 5-coach-chat-safety
issue 6 "Add the privacy boundary, transparency log and telemetry export" "type: feat,area: privacy,area: telemetry,priority: p0" "Backup demo 7 Nov" 6-privacy-telemetry
issue 7 "Integrate all features and produce the Android build" "type: chore,area: build,priority: p0" "Backup demo 7 Nov" 7-integrate-android-build
issue 8 "Write the 6-minute pitch script and jury Q&A" "type: docs,area: pitch,priority: p1" "Backup demo 7 Nov" 8-pitch-script-qa
issue 9 "Run the coach on an on-device model" "type: feat,area: slm,priority: p1" "On-device SLM 18 Dec" 9-on-device-model
echo "Done."
