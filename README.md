# Fajr Admin app (Android, React Native)

The phone app for the **admin dashboard** of Fajr Academy ERP: everything under `src/app/(dashboard)` on the
website, for super admins, admins and the custom dashboard roles (sales, after-sales, HR, accounts…).
It is a native React Native app (Expo SDK 58, React Native 0.88) that signs in to the same server as the
website, `https://app.fajracademy.io`, and uses the same `/api` routes, so it needs no server changes.

Students and teachers have their own app (`fajr-academy-app`, next to this folder). Accounts with the plain
`staff` role use the staff portal on the website.

| | |
|---|---|
| App name | Fajr Admin |
| Android package | `io.fajracademy.admin` (installs next to the student/teacher app) |
| Version | set in `app.json` (`expo.version`, `expo.android.versionCode`) |
| Server | `app.json` → `expo.extra.apiUrl` |

## Build the APK

Requirements on the PC: Node 20+, JDK 17, Android SDK (`ANDROID_HOME` set).

```bat
npm install --legacy-peer-deps
npm run build:apk
```

With npm 12 or newer, install with `npm install --legacy-peer-deps --allow-remote=root`: the Excel library
(`xlsx`) is downloaded from its maker's own site, which npm 12 refuses by default.

The APK is written to `dist\FajrAdmin-<version>.apk`. The first build takes a long time (it compiles the
native parts); later builds only re-bundle the JavaScript.

Windows limits file paths to 260 characters and the native build goes deeper than that. The project handles
it by itself (`plugins/with-release-signing.js`): native build folders are staged under
`%USERPROFILE%\.faa\cxx`, which can be deleted at any time to force a clean native build.

Other commands: `npm run typecheck` (TypeScript), `npm run export:check` (bundles the JavaScript without a
build, to catch broken imports), `npm run prebuild` (re-creates the `android/` folder from `app.json`).

To release a new version: raise `expo.version` and `expo.android.versionCode` in `app.json`, run
`npm run prebuild`, then `npm run build:aab` for Google Play (or `npm run build:apk` for a test copy). The app's
update popup opens Google Play, so raise the version numbers on the website only after the version is live there.

## The signing key (back it up)

`signing/` holds the release keystore and its passwords (the same key as the student/teacher app). Android
only installs an update over an existing app when it is signed with the **same key**, so if this folder is
lost, people must uninstall the app before installing a newer one. Keep a copy somewhere safe and never share
it. The folder is git-ignored on purpose.

## Project layout

```
App.tsx                 providers: safe area, theme, sign-in, toasts
app.json                Expo config (name, package, permissions, plugins)
plugins/                Android build tweaks applied on prebuild (release signing, Windows path limit)
scripts/build-apk.bat   one-step release build
src/
  api/                  client.ts (the one door to the server), session.ts (login token storage)
  auth/                 AuthContext (sign in / out, session restore, role check)
                        PermissionContext (can(module, action), PermissionGuard, AccessDenied)
  navigation/           menu.ts        the module menu and its permissions (mirror of the website sidebar)
                        registry.ts    collects every area's routes
                        AdminNavigator bottom tabs + pushed pages, permission check per page
                        nav.ts         useNav(): go(name), back(), openPath("/students")
  theme/                colours (light + dark) and the theme switch
  ui/                   the UI kit every screen is built from
  lib/                  format (dates, money, academy time), hooks (useFetch…), files (pick / upload / PDF),
                        export (Excel / CSV / PDF tables, Excel import), device helpers,
                        permissions.ts (copied unchanged from the website)
  screens/
    auth/               login, forgot password
    core/               Home tab (dashboard or module launcher), Menu tab, notifications
    dashboard/          the main dashboard ("/")
    students/           Student List, Add Student
    crm-extras/         Student Feedback, Affiliation Links
    leads/              Lead Management
    teachers/           Teacher List
    teacher-ops/        Add Teacher, Teacher Schedule, Teacher Category, Gems
    teacher-pay/        Teacher Salaries, Salary Reports per teacher, Payment Info, Salary Processing
    classes/            Classes Overview, Class Reports
    academics/          Course Management (with curriculum), TOT Quiz Management
    finance/            Finance & Billing, Manual Invoice, Salary Reports
    accounts/           Accounts Dashboard, Cash Book, Payment List, Reports (behind the PIN lock)
    staff/              Staff List, Attendance, Leave, Payroll, Daily Reports, Activity Logs
    hr/                 Employee List, Attendance List, Application List, E-Application
    ops/                Tasks, Support Tickets, CEO Requests, Global Notices
    comms/              Email Management, Bulk SMS
    system/             Roles & Permissions, Settings, System Health, Audit Logs, Visitor Stats, Admin Mobile App
                        (the latest release and how to install it)
    shared/             parts used by more than one area (ID card photo guide, Meta match quality)
```

Each folder under `screens/` has a `routes.tsx` that lists its pages (name, title, website path, permission).
To add a page: add it to the area's `routes.tsx`, and to `navigation/menu.ts` if it belongs in the menu.

## How it relates to the website

- Every screen is the phone version of a page under `src/app/(dashboard)` on the website and calls the same
  API route. When a page or route changes on the website, change the matching screen here.
- **Who can sign in:** any account whose role is not `student`, `teacher` or `staff`. What each person sees
  follows their role's permissions exactly as on the website (`src/lib/permissions.ts` is a copy of the
  website's file and must be re-copied when it changes; `navigation/menu.ts` mirrors the sidebar in
  `src/app/(dashboard)/layout.tsx`).
- **Buttons inside a page** follow one rule: where the server checks a permission for that action, the
  button shows only to roles the server accepts; where the website gates the same action somewhere, the app
  gates it everywhere; otherwise the app shows exactly what the website shows. Hiding a button is not
  security: many website API routes check no permission (some need no login at all), and those must be
  fixed on the server. The list, checked against the ERP code, is in `docs/website-server-issues.md`.
- **Female teacher and student photos** are hidden (initials instead) from roles without the
  `female-photos` permission, including in ID cards, PDFs and pickers.
- **Attendance check-in / check-out** on Home sends the phone's GPS position, like the website, and is
  refused without one. The app asks for location only while it is open ("while using the app"); background
  location is blocked in `app.json`. The server turns the coordinates into the street address.
- **Bottom tabs** are Home, up to three modules the role may open (Students, Teachers, Finance first), and
  Menu, which lists every permitted module with a search box.
- Sign-in: the server sets an `auth_token` cookie valid for 7 days. The app stores it encrypted on the phone
  and sends it with each request. When it expires the app returns to the login screen. Permissions are
  refreshed from the server every 5 minutes and whenever the app comes back to the foreground.
- "Download Excel / PDF" on the website becomes the phone's share sheet (save to Files, WhatsApp, Sheets…).
- Class times, "today" and "this month" follow Bangladesh time (UTC+6) on every phone.
- Some folders hold logic files copied unchanged from the website (`screens/<area>/lib/…`); each says in
  its first comment which website file it mirrors.
