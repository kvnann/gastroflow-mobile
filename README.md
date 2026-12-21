# gastroflow-mobile

Expo (SDK 58) app for iOS and Android. It is the worker app of Gastroflow, a multi-tenant
SaaS for restaurants in Germany. The same app turns a store tablet into a time clock (kiosk mode).

## Prerequisites

- Node 24 and pnpm
- Xcode (iOS simulator) and Android Studio (Android emulator, SDK, `adb`)
- Maestro for the UI flows, which needs Java 17. Android Studio's bundled JBR works as
  `JAVA_HOME`.
- The local stack from `gastroflow-infra` running on the host
- Access to the private `@kvnann` packages on GitHub Packages. Put a token with
  `read:packages` in your user-level `~/.npmrc`
  (`//npm.pkg.github.com/:_authToken=<token>`); never commit it. pnpm ignores
  credentials in a project `.npmrc`.

## Setup

```bash
pnpm install
cp .env.example .env
```

pnpm's default isolated `node_modules` layout works with Metro and autolinking on SDK 58,
so no `nodeLinker: hoisted` is configured.

## Configuration

`app.config.ts` reads these variables when the app is built or started:

| Variable               | Meaning                                                                                                          |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_API_URL`  | Required. Origin of the Gastroflow API; `https` for `preview` and `production`                                   |
| `EXPO_PUBLIC_WEB_URL`  | Optional. Origin of the web dashboard, named in the notes about tasks done on the web                            |
| `APP_VARIANT`          | `development` (default), `preview` or `production`; non-production names get a suffix                            |
| `APP_BUNDLE_ID`        | iOS bundle identifier and Android package; required for `preview` and `production`                               |
| `GOOGLE_SERVICES_FILE` | Optional. Path of `google-services.json` (Android push); an EAS file variable                                    |
| `EAS_PROJECT_ID`       | EAS project of the push tokens; required for `preview` and `production`, set it for `development` EAS builds too |

`development` falls back to `dev.gastroflow.local`. Empty values count as unset, so the file
from `cp .env.example .env` works as is. The variables are validated with Zod when the config
is evaluated (`src/build-env.ts`), so a build without a valid API origin fails instead of
producing an app that crashes on launch. The values reach the app through `expo-constants`
`extra` and are validated again in `src/config.ts`.

## Running against the local stack

The local stack binds the API to the host loopback only.

| Target                 | `EXPO_PUBLIC_API_URL`                                         |
| ---------------------- | ------------------------------------------------------------- |
| iOS simulator          | `http://localhost:3000`                                       |
| Android emulator       | `http://10.0.2.2:3000`                                        |
| Android phone over USB | `http://localhost:3000` after `adb reverse tcp:3000 tcp:3000` |
| Physical iPhone        | not supported against the local stack                         |

```bash
EXPO_PUBLIC_API_URL=http://localhost:3000 pnpm ios
EXPO_PUBLIC_API_URL=http://10.0.2.2:3000 pnpm android
```

## UI flows (Maestro)

Install [Maestro](https://docs.maestro.dev/getting-started/installing-maestro) (needs Java 17),
start the local stack, seed the fictional users and run a development build on a simulator:

```bash
cd ../gastroflow-infra && docker compose --profile app run --rm --no-deps api node dist/platform/seed-cli.js
EXPO_PUBLIC_API_URL=http://localhost:3000 pnpm ios
maestro test -e EMAIL=mia@example.com -e PASSWORD=<development password> .maestro/
```

The development password is `devPassword` in the backend's `src/platform/seed.ts`. Every flow
starts from a clean install (`clearState` plus `clearKeychain`, because the refresh token lives
in the iOS Keychain), so flows can run in any order. Selectors are testIDs, independent of the
device language. `register.yaml` creates one account per run and the API rate-limits
registration: run it once, never in a loop. If the iOS Strong Password sheet covers the
password field in the simulator, turn off Settings > Passwords > AutoFill Passwords there.

`accept-invitation.yaml` opens `gastroflow://invite?token=dev-invite-nina` on a closed, logged-out
app, signs in as `nina@example.com` and joins the seeded business. The token is the fixed dev
invitation that `seed-cli` prints; accepting it uses it up, so re-run the seed before repeating
the flow. The app keeps a pending invitation token only in memory and in SecureStore
(`gf.pendingInvite`) and forgets it on accept, on invalid or expired links, on an account
mismatch and on sign-out.

`set-pin.yaml` signs in as `lena@example.com`, checks the clock code `102` on the profile, sees
`1234` rejected and saves `1357`. It changes Lena's stored PIN, so it is repeatable; the PIN is
never kept on the device.

`availability.yaml` and `vacation.yaml` cover the availability form and the vacation screen. They
are written but not run in CI (no simulator there); `availability.yaml` needs an open availability
request for `lena@example.com` in the seed.

## Screens added with availability and absences

- `availability/` lists the person's open and closed availability requests; the form shows one
  week at a time with a week switcher, per-day kind, up to three time ranges in 15-minute steps
  and "copy previous week". Unsaved input survives week switches and is confirmed before leaving.
- `vacation` shows the vacation balance (current and next year), the person's own absences with
  withdraw for requested ones, a request-vacation sheet with a preview of the counted days and
  public holidays, and a report-sick sheet. Managers approve on the web.
- Push notifications for availability requests, absences and plan runs open the matching screen.

## Kiosk mode (store tablet)

A tablet is paired once; a stored device token means the app starts as the time clock and shows
nothing else until the tablet is unpaired or its token is revoked.

- **Pairing.** A manager creates a tablet on the web (Time tracking > Tablets) and gets a
  six-digit code, valid for 10 minutes. On the tablet open the login screen, tap "Als Stempeluhr
  einrichten" and enter the code. A worker session on that device is signed out first. The
  device token lives in the keychain only (`kiosk-device-token`, `kiosk-device-context`) and is
  deleted on unpairing, on revocation and on a fresh install.
- **Clocking.** Workers enter their clock code, then their PIN. Online, the server answers with
  the worker's state and today's shifts and the tablet shows only the allowed actions (start,
  pause, resume, end). After 10 seconds without a touch, or 3 seconds after a confirmation, the
  keypad is back and the PIN and ticket are gone from memory.
- **Offline.** When the server cannot be reached the tablet uses its cached roster (clock code,
  first name, state; refreshed every 15 minutes). Events wait in the SQLite table `kiosk_queue`
  and are sent with growing pauses (5 s, 15 s, 60 s, then every 5 minutes), on every new event and
  when the app returns to the foreground. Ids are made on the tablet, so a resend after a lost
  response is answered as a duplicate. An event made offline keeps the worker's PIN in its queue row until the server has
  answered; nothing else on the tablet stores a PIN, and no PIN hash is ever sent to it. A banner shows the number of events
  not yet sent, and a second one appears when the tablet's clock is more than 2 minutes off.
- **Leaving kiosk mode.** Press the store name for 3 seconds, enter the clock code and PIN of a
  manager with edit access to time tracking. The tablet refuses while events are still unsent.
- **Pin the app.** Without pinning, a worker can leave the app. iOS: Settings > Accessibility >
  Guided Access, turn it on, open Gastroflow and triple-click the side button. Android: Settings >
  Security > App pinning (name varies), open Gastroflow, then Overview > Pin. The app keeps the
  screen awake and blocks the Android back button.
- A development build is needed (`expo-sqlite`, `expo-keep-awake` and `expo-crypto` are native
  modules): `pnpm ios` / `pnpm android` or an EAS development build.

Workers see their own clocked time in **My hours** (home card "Diesen Monat", then a month switcher
with the last 12 months, per day the times, pauses, flags, corrections and the month totals).
`kiosk-pair-and-clock.yaml` and `my-hours.yaml` cover both; they are written but not run (see their
headers for the pairing code and clock codes they need).

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm expo-doctor
```

Vitest covers plain TypeScript modules that do not import `react-native`. Screens are
covered by Maestro flows.

## EAS builds

`eas.json` defines three profiles, each setting `APP_VARIANT`:

- `development`: development client, internal distribution
- `preview`: internal distribution
- `production`: store distribution

Set `EXPO_PUBLIC_API_URL`, `APP_BUNDLE_ID` and `EAS_PROJECT_ID` per profile as EAS environment variables.

### Push notifications: owner steps

Nothing below is committed; all of it lives in EAS.

1. Set `EAS_PROJECT_ID` for every EAS build profile, including `development` (`eas init` prints it).
2. iOS: let EAS manage the credentials, or upload an APNs key (`eas credentials`), for each bundle id.
3. Android: create a Firebase project for the package name, then
   - add the downloaded `google-services.json` as an EAS environment variable of type file named
     `GOOGLE_SERVICES_FILE` (`eas env:create`), so `app.config.ts` can point `android.googleServicesFile` at it;
   - upload the FCM v1 service account key under Credentials > Android > Service credentials
     (`eas credentials`).
4. Push needs a development, preview or production build on a physical device; Expo Go and
   simulators cannot receive pushes.

Signing credentials live only in EAS; nothing secret belongs in this repository.
