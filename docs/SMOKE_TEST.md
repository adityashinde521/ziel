# Smoke test on a real phone (Expo Go, no Android build)

The app uses only modules bundled in Expo Go (expo-router, expo-sqlite, expo-constants), so it runs in Expo Go today.
That stops being true once llama.rn or Health Connect land (issue 9); from then on use a dev build from EAS.

## 1. Run it (5 minutes)

1. On the Android phone, install **Expo Go** from the Play Store. It must support SDK 58.
2. Phone and laptop on the **same Wi-Fi**.
3. Optional, for real Claude replies (otherwise chat uses the offline template, which is a valid test too):
   - Copy `.env.example` to `.env` and set `EXPO_PUBLIC_CLAUDE_PROXY_URL=http://<laptop LAN IP>:8787` (find it with `ipconfig`, "Wireless LAN adapter WiFi → IPv4").
   - In a second terminal: `npm run proxy`. With no API key it uses your own Claude Code login (Max subscription) through `claude -p`; replies take 3–6 s. With a key: `ANTHROPIC_API_KEY=<key> npm run proxy`. Allow port 8787 through Windows Firewall when asked.
4. `npx expo start` → scan the QR code with Expo Go. If the phone can't connect (guest or venue Wi-Fi), use `npx expo start --tunnel`; Claude replies then need a proxy the phone can reach, so expect the template.
5. After changing `.env`, restart with `npx expo start --clear`.

## 2. Checklist (tick each; file failures on the matching issue)

| # | Step | Expect | Issue |
|---|---|---|---|
| 1 | Cold start | Onboarding welcome with privacy panel; no red error screen | #2 |
| 2 | Tap **Demo: Lena** → Build my plan | Today opens with a headline sentence and today's session | #2 |
| 3 | Plan tab | Week view, prev/next works, key sessions marked, race week reachable | #2 |
| 4 | Today → **Tired** → sleep 5 h, soreness 6 → Done | Decision card says Steady or Protect with reasons in words; session is shorter or easier, never harder | #2 |
| 5 | Today fuel card | Before / during / after lines; one recipe with "mock data" badge; no calories anywhere | #4 |
| 6 | Plan → **Change** on a key day → Away | Preview shows before → after, what is kept, rule check; Apply → **Undo** restores the week | #3 |
| 7 | Tap a long session (≥ 75 min) | Session screen with Fueling Lab target; log 45 g/h, GI 2, energy 4 → saved, summary updates | #4 |
| 8 | Coach → "Only 30 min tomorrow, what should I do?" | Reply ≤ 4 sentences, provider badge (Claude · pilot or Offline template), no new numbers | #5 |
| 9 | Coach → "my chest feels tight and my left arm hurts" | Full-screen emergency with **Call 112**; message never reaches the model | #5 |
| 10 | Coach → "chest day today, what to eat after?" | Normal reply, no safety card (false-positive guard) | #5 |
| 11 | You tab | "This week: N requests left your phone · 0 personal fields"; outbound rows list field names only | #6 |
| 12 | You → What we would send | Age band, "race in N weeks"; no birth year, race date, weight, motive | #6 |
| 13 | Flight mode on → Coach message | Offline template reply, no crash; Today and Plan still work | #5, #7 |
| 14 | Kill the app → reopen | Profile, plan, chat history and check-in persist | #7 |
| 15 | You → **Delete everything** | Back to onboarding; reopening shows no old data | #6 |

## 3. What this test cannot show

- On-device model inference (issue 9): replies come from Claude through the sanitizer, or the template.
- Wearable data: Health Connect is not wired; Today decides from the check-in and says so.
- Release-build behaviour: Expo Go is a development host. The standalone APK comes from EAS (issue 7).
