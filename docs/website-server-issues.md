# Fajr Academy ERP: website and API issues

These problems in the website and its API were found while the Android admin app (Fajr Admin) was built and tested against a local copy of the ERP with made-up data. The app calls the same API, so every fix has to happen on the server. No ERP code was changed.

Hiding a button in the app or on the website does not protect an API route. Anyone with a valid sign-in token can call a route directly, and for the public paths anyone at all can. Each permission rule has to be checked inside the route handler.

Notes for reading this:

- Paths are relative to the ERP repo root. Line numbers are from the code as it stood on 13 November 2026.
- Most permission fixes use the existing helper `getModuleActor(request, module, action)` from `src/lib/module-access.ts`, which `POST /api/admin/notices` already uses. It refuses the portal roles (`teacher`, `student`, `staff`), so routes that also serve a person's own record need a separate owner check.
- `sales1`, `sales2` and `teacher1` are made-up test accounts. `sales1` has a custom sales role with Read on a few modules only.
- Ids come from the review notes. A few C and H ids sit under a lower severity.

## Fix first

1. **C1:** Any signed-in account, a student included, can reset the super admin's password or make itself super-admin through `/api/users` and `/api/roles`.
2. **C2:** Anyone, without signing in, can read every teacher's personal, pay and bank data, reset teacher passwords, and create, edit or delete teachers.
3. **C3:** Anyone, without signing in, can export every student, reset student passwords, and edit, import or reassign students.
4. **C5:** A caller can get treated as an admin. On public paths a signed-out caller only has to send its own `x-user-*` headers, which is enough to delete any student. On the task, attendance and teacher-note routes, adding an unsigned `token` cookie lets any signed-in account act as any user.
5. **C6:** Anyone, without signing in, can read, create, edit and delete payment records.
6. **C7:** Anyone, without signing in, can create, edit and delete courses and read enrolled students' phone numbers and emails.
7. **C8:** Any signed-in account can reset staff passwords, create or delete staff, mark payroll paid and approve leave.
8. **C9:** The salary hub treats a signed-in student as admin and sends it every teacher's and staff member's pay and bank details. Any signed-in account can create, change or delete salary records.

Two changes in `src/proxy.ts` close the signed-out part of C2, C3, C5, C6, C7 and C10. First, narrow `PUBLIC_PATHS` to the paths that really must be public. Second, delete incoming `x-user-*` headers on every request. After that, each route still needs its own permission check. Also rotate the Cloudinary API secret now (H22), because it is in git history.

---

## Critical

### C1: Any signed-in account can reset any password, change any user's role, and create or edit roles (`/api/users`, `/api/roles`)

**Impact:** A student, teacher or limited staff account can reset the super admin's password and take over the whole ERP. The same account can make itself super-admin, create a role with the `*` wildcard, edit or delete roles, and create or delete users. A password reset also copies the new hash into the matching Teacher, Student and Staff profiles. `GET /api/users` lists every office account to anyone signed in.

**Where:**
- `src/app/api/users/route.js:15` GET, `:30` POST
- `src/app/api/users/[id]/route.js:15` GET, `:26` PUT (resolves the new role's permissions at `:37-46`), `:71` DELETE
- `src/app/api/users/[id]/password/route.js:7` PUT (writes the hash into Teacher/Student/Staff at `:34-50`)
- `src/app/api/users/[id]/role/route.js:5` PUT: `updateUserRole(id, role, permissions || [])` accepts any role
- `src/app/api/roles/route.js:18` GET, `:38` POST, `:78` DELETE, `:113` PUT
- `src/proxy.ts:76-90` only checks for a valid token. `ROLE_PATHS` (`:43-47`) covers pages, not API routes.
- The website hides these buttons in the UI only: `src/app/(dashboard)/roles/page.tsx:567`, `:759`, `:768`
- Tested as `sales1` with fake ids. Every route got past the auth stage: `PUT /api/users/<fake>/password` → 404 "User not found", `PUT`/`DELETE /api/users/<fake>` → 404, `PUT /api/roles` → 400 "Missing role ID", `DELETE /api/roles` → 404, `POST /api/roles` → 400. `GET /api/roles` and `GET /api/users` returned 200.

**Fix:** Add `getModuleActor(request, "roles-permissions", read|create|update|delete)` to every `/api/roles` and `/api/users` handler, including `users/[id]/role`. Only a super-admin may assign the `super-admin` or `admin` role or `*`. The Settings page uses the same routes for self-service (`src/app/(dashboard)/settings/page.tsx:285`, `:298`). So first add a separate "change my own profile/password" route that requires the current password and touches only the caller's own record. Then gate the admin routes strictly.

### Routes left open by `PUBLIC_PATHS` (C2, C3, C6, C7)

These four have one cause. `src/proxy.ts:21-31` lists `/api/payment`, `/api/teachers`, `/api/courses` and `/api/students` as public, and `isPublicPath` (`:39-41`) matches them with `startsWith`. Every route under those prefixes skips the proxy's sign-in check, and most of the handlers check nothing themselves. Because the match is by prefix, `/api/payment` also covers `/api/payments`. `/api/upload` (C10, under High) is open for the same reason.

#### C2: Every `/api/teachers/*` route works without signing in: read all teacher data, reset teacher passwords, create, edit and delete teachers and categories

**Impact:** Anyone on the internet, without signing in, can:
- Download every teacher's phone, address, salary fields, bank/payment info and NID picture, plus the names, phones and emails of the students assigned to them.
- Create, edit or delete teachers.
- Reset any teacher's password and then sign in as that teacher.
- Assign or unassign students.
- Read any teacher's salary history and notes.
- Create, rename or delete teacher categories.

Adding or deleting a teacher note needs a sign-in, but any signed-in account can do it. No route here refuses a signed-in account that lacks `teacher-management`, so every website permission gate on these actions is only cosmetic.

**Where:**
- `src/proxy.ts:29` (`/api/teachers` in `PUBLIC_PATHS`, prefix match at `:40`)
- `src/app/api/teachers/route.js` GET `:11`. POST `:37` is limited only by a 3/min limiter at `:40-44`, keyed on the spoofable `x-forwarded-for` (H21).
- `src/app/api/teachers/[id]/route.js` GET `:7`, PUT `:18`, DELETE `:48`
- `src/app/api/teachers/[id]/password/route.js:9` PUT (hashes and saves any new password)
- `src/app/api/teachers/[id]/students/route.js` GET `:13`, POST `:39`; `src/app/api/teachers/[id]/students/unassign/route.js:10` POST
- `src/app/api/teachers/[id]/salary-history/route.js:4` GET
- `src/app/api/teachers/[id]/notes/route.js`: GET `:12` is open. POST `:41-44` and DELETE `:90-93` need a sign-in but check no permission.
- `src/app/api/teachers/category/route.js` GET `:5`, POST `:14`; `src/app/api/teachers/category/[id]/route.js` PUT `:5`, DELETE `:34`
- `src/queries/teacher-queries.js:89-150`: `getAllTeachers` returns full documents with `paymentInfo`, salary fields and `studentsList` (phone, email).
- The only route under this prefix that checks a module permission is `src/app/api/teachers/[id]/salary-calculator/route.ts:47`, and that check can be forged (C5).
- Tested signed out: `GET` salary-history 200, `GET` notes 200, `PUT /api/teachers/[id]` 200, `POST /api/teachers/category` 200, then `DELETE /api/teachers/category/<id>` 200 "Category deleted".

**Fix:** Remove `/api/teachers` from `PUBLIC_PATHS`. If the public `/teacher-registration` form needs to create teachers, give it its own narrow route under `/api/public` that accepts only the registration fields. Add `getModuleActor(request, "teacher-management", read|create|update|delete)` to every handler. Use `teacher-salaries:read` for salary-history and `teacher-payment-info` for payment data. Once this is closed, consider forcing password resets for teachers.

#### C3: Every `/api/students/*` route works without signing in: student list and export, password resets, edits, certificate approval, teacher reassignment, bulk import

**Impact:** A signed-out caller can:
- Get every student's phone, email, fees, notes and CRM ids. The export returns up to 100,000 rows in one call.
- Create or edit students.
- Reset any student's password and sign in as that student.
- Approve certificates, reassign teachers and bulk-import students.

In testing, a signed-in sales account without update permission really did reassign a teacher.

**Where:**
- `src/proxy.ts:31`
- `src/app/api/students/route.js` GET `:38`, POST `:62` (IP rate limit only)
- `src/app/api/students/[id]/route.js` GET `:11`, PUT `:24`
- `src/app/api/students/[id]/password/route.js:9` PUT
- `src/app/api/students/[id]/certificate/route.js:8` PATCH
- `src/app/api/students/[id]/teacher-history/route.js:158-170` POST
- `src/app/api/students/export/route.js:9-35` GET
- `src/app/api/students/import/route.js:11` POST
- `DELETE /api/students/[id]` does check, but it trusts headers the caller can forge (C5).
- Tested signed out with a fake id: `PUT [id]`, `PUT [id]/password`, `POST teacher-history` and `PATCH certificate` all reached the database and answered "Student not found" instead of 401.

**Fix:** Remove `/api/students` from `PUBLIC_PATHS`. Allow only the public registration flow explicitly: `POST /api/students` and `/api/students/check`, or move them under `/api/public`. Add `getModuleActor(request, "student-crm", action)` to each handler. Export uses read, import uses create, and certificate and password use update. The registration path must also ignore fee fields (H20).

#### C6: Payment routes work without signing in (`/api/payment` also matches `/api/payments`) and check no finance permission

**Impact:** A signed-out caller can read the whole payment ledger, including the export with student phone and email, and can create, edit or delete payments. Signed-in roles with only `finance-billing` Read can also record, edit and delete payments. The website `/finance` page offers those controls to every role that can open it.

**Where:**
- `src/proxy.ts:21` (`/api/payment`, prefix match at `:40`)
- `src/app/api/payments/route.js` GET `:7` (ledger and stats), POST `:47`
- `src/app/api/payments/[id]/route.js` GET `:9`, PUT `:20`, DELETE `:154`
- `src/app/api/payments/export/route.js:8` (limit 100000, includes `studentPhone` and `studentEmail`)
- Only two payment routes check anything. `src/app/api/payments/students/route.ts` verifies the cookie with `getRequestActor()` (`:15-17`) and then requires `finance-billing:read` (`:18`). `src/app/api/payments/import-invoices/route.js:50-68` requires super-admin.
- `src/app/(dashboard)/finance/page.tsx` imports `usePermissions` but calls `can()` for no write action. The module is defined at `src/lib/permissions.ts:66`.
- Tested as `sales1` (`finance-billing` Read only) on its own record: POST 201, PUT 200, DELETE 200.

**Fix:** Narrow the public entry to the SSLCommerz callbacks only (`/api/payment/` with the trailing slash, or the exact `/api/payment/sslcommerz/*` paths). Add `getModuleActor(request, "finance-billing", read|create|update|delete)` to every `/api/payments` handler, including export. Gate the `/finance` Record, Edit, Delete, Status and MR controls with `can("finance-billing", action)`.

#### C7: Course routes work without signing in: create, edit, delete, enrol, overwrite curriculum; enrolled students' contacts readable

**Impact:** A signed-out caller can create, edit or delete courses, enrol students and overwrite any curriculum. `GET /api/courses/[id]` gives anyone every enrolled student's phone, email and status. The website's `course-management` gates only hide buttons.

**Where:**
- `src/proxy.ts:30`
- `src/app/api/courses/route.js:24` POST
- `src/app/api/courses/[id]/route.js:25` PUT, `:88` DELETE
- `src/app/api/courses/[id]/enroll/route.js:4` POST
- `src/app/api/courses/[id]/curriculum/route.js:36` PUT
- `src/queries/course-queries.js:146-148`: `GET [id]` returns enrollments with student phone, email and status
- Tested with curl and no cookie: `POST /api/courses` 201, then `DELETE /api/courses/<id>` 200.

**Fix:** Remove `/api/courses` from `PUBLIC_PATHS`. If the landing page needs a course list, add a read-only route under `/api/public` that returns no student data. Add `getModuleActor(request, "course-management", read|create|update|delete)` to each handler; enroll and curriculum use update.

### C5: The API trusts identity the caller supplies: forged `x-user-*` headers on public paths, and unverified tokens in `getAuthenticatedUser`

**Impact:**
- On a public path with no valid cookie, the proxy passes the client's own `x-user-id`, `x-user-role` and `x-user-name` headers to the route unchanged. The proxy also treats any path containing a `.` as public, so this works there too.
- A signed-out request with `x-user-role: admin` can delete any student, because the role check needs no user id. The created/updated timestamp override on student PUT can be unlocked the same way.
- `getModuleActor` trusts `x-user-id` plus any non-portal `x-user-role`, then reads the real role from the database. A forged id of a real, active admin therefore passes the `teacher-management` check on `/api/teachers/[id]/salary-calculator`. It also switches off the female-photo rule on `/api/students`, `/api/teachers`, `/api/courses` and `/api/payments` replies.
- The admin ids and roles needed for this appear in the `createdBy`/`lastUpdatedBy` stamps of those same public replies.
- `getAuthenticatedUser` takes the first `auth_token=` or `token=` cookie. When the signature check fails, it falls back to `jwt.decode`, so it accepts an unsigned token naming any user id. On signed-in paths the proxy verifies only `auth_token`. Any signed-in account can therefore put `token=<forged>` ahead of its own valid `auth_token` and act as any user, an admin included. This works on the task routes, device attendance (`/api/attendance`), teacher notes and the free-teacher finder. On public paths no valid cookie is needed at all.

`/api/payments/students`, the accounts module and Bulk SMS are safe from both problems. They verify the cookie themselves, or they compare the user with the proxy-set `x-user-id`.

**Where:**
- `src/proxy.ts:65-73`: on a public path, or any path containing `.`, with no valid token, it returns a bare `NextResponse.next()` at `:73`. Only the signed-in branches (`:66-71`, `:118-123`) overwrite the headers. The comment at `src/lib/module-access.ts:2-3` says the proxy always overwrites them, which is not true.
- `src/app/api/students/[id]/route.js:119-137`: DELETE reads `x-user-role` and allows `["super-admin","admin"]`. The PUT timestamp override at `:37-68` does the same.
- `src/lib/module-access.ts:55-71` (`getModuleActor`). It is used by `src/app/api/teachers/[id]/salary-calculator/route.ts:47` and by `canSeeFemalePhotos` (`src/lib/photo-access.ts:12-13`).
- `src/lib/record-stamp.ts:30-32`: `loadStampUsers` puts office users' `_id` and `role` into replies.
- `src/lib/server-auth.js:46` (first `auth_token` or `token` cookie), `:79-87` (`jwt.decode` fallback). Callers without a cross-check: `src/app/api/tasks/**`, `src/app/api/attendance/route.js:53`, `:136` (admin rule at `:26`), `src/app/api/teachers/[id]/notes/route.js:41`, `:90`, `src/app/api/admin/teachers/schedule/availability/route.js:113`.
- Safe patterns already in the code: `src/app/api/payments/students/route.ts:13-17` (`getRequestActor()` verifies the cookie), and `src/lib/accounts/server.ts:68-72` and `src/lib/sms/server.ts:48-52` (the user must match the proxy-set `x-user-id`).
- Found by code reading; not exercised on the test server.

**Fix:**
- In `src/proxy.ts`, always copy the request headers and delete `x-user-id`, `x-user-role` and `x-user-name` before every `NextResponse.next()`, on every path. Set them only from a verified JWT payload.
- Stop treating every path that contains `.` as public for `/api/*` (`proxy.ts:65`).
- Change the student DELETE and PUT checks to `getModuleActor` or the verified cookie.
- In `getAuthenticatedUser`, remove the `jwt.decode` fallback and read only the `auth_token` cookie, which is the one the proxy verified. Until then, add the same `x-user-id` comparison the accounts and SMS helpers use.

### C8 / L9: Any signed-in account (students and teachers included) can create or delete staff, reset staff passwords, mark payroll paid and approve leave (`/api/staff/*`); the empty-state "Add" button skips the create gate

**Impact:** Any signed-in account can:
- Reset a staff member's password and sign in as them.
- Create or delete staff. POST passes the body straight into `new StaffModel(data)`, so any schema field can be set.
- Create, edit, delete or mark paid any payroll.
- Approve leave and daily reports.
- Edit or delete activities.
- Read the full staff directory.

On the website, the empty-state "Add First Staff Member" button is shown to every viewer, while the header's "Add New Staff" needs create. Because the API is open, that button really creates staff for users without create.

**Where:**
- `/api/staff` is not public, so any valid token passes the proxy, and no handler checks a role or permission.
- `src/app/api/staff/route.js` GET (the limited sales role got the full directory), POST `:22` (`new StaffModel(data)` at `src/queries/staff-queries.js:83-88`)
- `src/app/api/staff/[id]/route.js:16` PUT, `:50` DELETE
- `src/app/api/staff/[id]/password/route.js:7` PUT
- `src/app/api/staff/payroll/route.js:21` POST; `src/app/api/staff/payroll/[id]/route.js:4` PUT, `:17` DELETE
- `src/app/api/staff/leave/[id]/route.js:4` PUT
- `src/app/api/staff/daily-reports/[id]/route.js:4` PUT
- `src/app/api/staff/activities/[id]/route.js:4` PUT, `:26` DELETE
- UI-only gates: `src/app/(dashboard)/staff-management/page.tsx:186`, `:370`, `:376`, `:382`. The ungated empty-state button is at `:300-303`.

**Fix:** Add `getModuleActor(request, "staff-management", read|create|update|delete)` to every `/api/staff*` handler, refuse portal roles, and whitelist the fields POST accepts. Payroll, leave and daily reports should use the module that owns those approvals. The staff portal's activity tracker also calls `PUT /api/staff/activities/[id]` (`src/app/(staff)/staff/activity-tracker/page.tsx:96-100`). Let a staff member update only their own activities, and require the module for everyone else. Gate the empty-state button with `can("staff-management", "create")`.

### C9: `/api/admin/salary` treats a student's token as admin, and lets any signed-in account generate, change or delete payroll

**Impact:** A signed-in student receives every teacher's and staff member's payroll together with their bank details. The same happens for any token whose id is missing from the collection its role is looked up in. That includes a teacher or staff token whose id belongs to a User document, and a deleted account whose 7-day JWT is still valid. Any signed-in account can create salary records, mark them paid or unpaid, change bonus or deduction, or delete them by calling POST, PATCH or DELETE directly. None of these writes an audit log. The website hides these controls only through `isAdmin` in the GET reply. A custom office role without `*` gets `isAdmin=false` and empty lists from GET, so nothing leaks to it there.

**Where:** `src/app/api/admin/salary/route.js`:
- `:47-56`: tokens that are not teacher or staff are looked up in `UserModel`. Students live in `StudentModel` (`src/app/api/auth/login/route.js:89-94`, `src/queries/user-queries.js:110-137`), so `currentUser` is null.
- `:67-69`: `else if (!currentUser) { isAdmin = true; }` (a leftover dev fallback)
- `:73` loads all PaymentInfo; `:81-152` returns all teachers and staff
- `:507-593`: the `generate_salary` branch has an "Admin only" comment but checks nothing
- `:602` PATCH and `:652` DELETE: no check

**Fix:** Delete the `isAdmin = true` fallback. Decide admin from the module permission. The `/salary` page is gated by `salary-management` (`src/app/(dashboard)/layout.tsx:65`), so check that (or `teacher-salaries` / `staff-payroll` per record type). `getModuleActor` answers 403 for the teacher, staff and student roles, so resolve the self-service case (own record only) before or apart from it. Every other caller gets 403. Require the same permission on `generate_salary`, PATCH and DELETE, and add audit logs to them.

---

## High

### C4: Student API replies include the bcrypt password hash; new students default to `123456`

**Impact:** While C3 is open, anyone signed out can collect every student's password hash. Students created without a password get `123456`, so anyone can sign in as them without cracking anything. Signed-in screens also receive hashes they never use. Teacher hashes do not leak, because `password` has `select: false` in `src/model/teacher-model.js:92-96`. C3 already allows a direct password reset, so this adds less on top of it.

**Where:**
- `src/model/student-model.js:28`: `password` without `select: false` and with no transform
- `GET /api/students`: `getAllStudents`, `src/queries/student-queries.js:447-452` (no select)
- `GET /api/students/[id]`: `src/queries/student-queries.js:550`
- `PUT /api/students/[id]` returns `updateStudent`'s lean document (`src/queries/student-queries.js:814-818`, `src/app/api/students/[id]/route.js:110`)
- `POST /api/students/[id]/teacher-history` returns `student.toObject()` (`src/queries/teacher-queries.js:543`, `:587`; route `:194-198`, `:226-230`)
- Default password: `src/app/api/students/route.js:116` `body.password || "123456"`, and again in the retry path at `:223`

**Fix:** Set `select: false` on the Student `password` path and select `+password` only at login (or add `.select("-password")` to every Student read and update). Strip the hash from the PUT and teacher-history replies. Stop the `123456` default: generate a random password or force a change on first login.

### C10: `/api/upload` accepts files from anyone without signing in

**Impact:** Anyone can upload image-class files (which include PDF, SVG and GIF) into the academy's Cloudinary account. The app sets no size cap; only the Cloudinary plan limits it. This uses up storage and bandwidth and hosts arbitrary images or PDFs under the academy's cloud name. No data leaks through this route.

**Where:**
- `src/proxy.ts:28` lists `/api/upload` as public.
- `src/app/api/upload/route.js:4-31` has no session, type or size check and uploads to the folder `fajra_academy_avatars`.
- The public teacher registration page calls it: `src/app/(auth)/teacher-registration/page.tsx:151`.

**Fix:** Remove `/api/upload` from `PUBLIC_PATHS` and require a session. Teacher registration needs uploads, so give it a separate rate-limited route that accepts only images under a size cap. Rotate the Cloudinary secret too (H22). Anyone holding it can upload or delete directly, bypassing this route.

### H1: Users with Bangla or Arabic names are signed out right after login (`x-user-name` header crash)

**Impact:** Every account whose full name has non-Latin letters (Bangla or Arabic) is thrown out right after signing in, on the website and in the app. Public-path requests return 500, including `/api/auth/me` and `/api/auth/login` while the cookie exists. In testing, teacher accounts got 401 from `/api/admin/classes` and `/api/admin/emails`. That came from this crash, not from a permission check.

**Where:**
- `src/proxy.ts:70` and `:121`: `requestHeaders.set("x-user-name", (payload.fullName as string) || "")` throws "TypeError: Cannot convert argument to a ByteString ... value of 2478" for non-Latin names.
- On signed-in paths, the catch at `:124-130` returns 401 and deletes the cookie. On public paths, `:70` is outside any try, so the request fails with 500.
- Seen with the seeded `sales2` and `teacher1`, who have Bangla names.

**Fix:** Set the header with `encodeURIComponent(fullName)` and decode it where it is read, or drop the header and look up the name on the server.

### Routes that check only sign-in (H2, H3, H4, H5, H7, H8, H9, H10, H11)

On these routes, `src/proxy.ts:76-90` only checks for a valid token, and the handler checks no module permission. Student, teacher and staff portal tokens pass as well. Unless an item says otherwise, the fix is a `getModuleActor(request, module, action)` call at the top of each handler.

#### H2: Class monitor and teacher-activity APIs check no permission: every class, phone number and meet link goes to any signed-in account

**Impact:** Any signed-in account, students and teachers included, can read every live and scheduled class with teacher and student phone numbers and meeting links. It also gets every teacher's phone and monthly class statistics.

**Where:**
- `src/app/api/admin/classes/route.js:27-29`
- `src/app/api/admin/classes/realtime/route.js:19-21`
- `src/app/api/reports/teacher-activity/route.ts:9-11`
- `sales1`, which lacks `classrooms`, got 200 with student phone numbers in the reply.

**Fix:** Add `getModuleActor(request, "classrooms", "read")` to all three routes.

#### H3: Teacher salary APIs need only a login: list, create, approve, pay, rewrite and delete

**Impact:** Any signed-in account, including teacher, student and staff tokens, can:
- List every teacher's salary records. Each row carries the teacher's PaymentInfo (bank account).
- Create records, approve them, mark them paid ("Pay Now") or delete them. Approving sets status `paid`, a random `invoiceId` string and `paidAt`; it creates no invoice document.
- Rewrite any field of a record through PATCH, including `teacher`, `calculatedAmount` and `baseValue`, because extra body fields are spread into `$set`.
- Read every teacher, deleted ones included, with email and phone, plus every teacher's rate and the student fees paid to each teacher.

**Where:**
- `src/app/api/admin/teacher-salary/route.js:12` GET, `:25` POST, `:49` PATCH (`...otherUpdates` → `updateTeacherSalary`), `:86` DELETE
- `src/queries/admin-salary-queries.js:32-46`: `getAllTeacherSalaries` attaches PaymentInfo to every row
- `src/app/api/admin/teacher-salary/teachers/route.js:5`
- `src/app/api/reports/teacher-salary/route.ts:13`
- `teacher-salaries` (`src/lib/permissions.ts:37`) is used only for sidebar links.

**Fix:** Add `getModuleActor(request, "teacher-salaries", read|create|update|delete)` to each handler, and whitelist the fields PATCH may change.

#### H4: Teacher bank details (`/api/admin/teacher-payment-info`) go to any signed-in account

**Impact:** Any signed-in account, students and teachers included, gets every active teacher's bank account, branch and routing numbers.

**Where:** `src/app/api/admin/teacher-payment-info/route.js:6` GET checks only the proxy login. The `teacher-payment-info` permission (`src/lib/permissions.ts:38`) only gates a sidebar link (`src/app/(dashboard)/admin/page.tsx:950`).

**Fix:** Add `getModuleActor(request, "teacher-payment-info", "read")`.

#### H5: Email log and bulk email broadcast need only a login (`/api/admin/emails`)

**Impact:** Any signed-in account can read the whole email log. It can also send HTML email from the academy's mail account to every active student, teacher or staff member, which allows phishing or spam in the academy's name. Bulk SMS correctly answers 403 for the same user.

**Where:**
- `src/app/api/admin/emails/route.js:12` GET and `:26` POST have no module check. `sales1`, which has no `email-management`, got GET 200.
- `src/app/(dashboard)/emails/page.tsx` has no `can()` check either; only the sidebar hides it (`src/app/(dashboard)/layout.tsx:73`).

**Fix:** Add `getModuleActor(request, "email-management", "read")` to GET and `"create"` to POST, and gate the page.

#### H7: Support ticket routes need only a login: list all tickets, reassign, resolve, close, reply

**Impact:** Any signed-in account, including teacher and student portal accounts, can:
- List every ticket together with the assignable-user list.
- Reassign, resolve or close any ticket, or overwrite any of its fields through `PUT /api/support/[id]`.
- Post replies into any ticket, which flips it to in-progress.

**Where:**
- `src/app/api/support/route.js:9` GET, `:112` PATCH
- `src/app/api/support/[id]/route.js:4` GET, `:15` PUT (`updateTicket(id, updateData)` with any body fields)
- `src/app/api/support/reply/route.js:9-14` checks only `x-user-id` and sets in-progress at `:67`
- `sales1` (no `support-tickets`) got 200.

**Fix:** Add `getModuleActor(request, "support-tickets", read|update)` to each handler. Whitelist the fields PUT may change. Limit replies to the ticket owner and support staff.

#### H8 / L7: Any signed-in account can read, edit or delete global notices; the website shows Create, Edit and Delete to everyone

**Impact:** Any signed-in account, students and teachers included, can read, edit or delete every global notice by calling the API; only creating one is protected. On the website, "Create Notice" and the row Edit/Delete buttons are shown to every viewer. Create answers 403 for read-only users, but their Edit and Delete go through.

**Where:**
- `src/app/api/admin/notices/route.js:8` GET has no check. POST (`:19-22`) checks `notice-board:create`.
- `src/app/api/admin/notices/[id]/route.js:6` PUT and `:39` DELETE have no check.
- `src/app/(dashboard)/notices/page.tsx:141-147` (Create), `:195-206` (Edit/Delete)
- `sales1` got GET 200.

**Fix:** Add `getModuleActor(request, "notice-board", ...)` with read on GET, update on PUT and delete on DELETE. Gate Create, Edit and Delete with `can("notice-board", action)`. The Notice model allows a `staff` audience (`src/model/notice-model.js:13`), but staff never see notices. `notifyNotice` (`src/lib/push/events.ts:127`) sends only to students and teachers. The only reader is the teacher portal (`src/queries/teacher-portal-queries.js`, `targetRole` in `all`/`teacher`). Add a `staff` option to the form only together with a place where staff actually see notices.

#### H9: Any signed-in account can award or deduct any teacher's gems, with no audit log

**Impact:** A student, teacher or staff account can change any teacher's gem totals, which feed the leaderboard and rewards. Nothing records who did it.

**Where:** `src/app/api/admin/teacher-gems/route.js:7` GET and `:49-70` POST, which calls `manualGemsAdjustment` (`src/service/gems-service.js:282`). Both check only the proxy login. There is no `teacher-gems` check and no `recordAuditLog`.

**Fix:** Add `getModuleActor(request, "teacher-gems", read|update)`, and `recordAuditLog` on POST. M28 covers the deduction maths.

#### H10: Class schedule routes need only a login: create, change and delete schedules and class sessions, and rewrite a student's teacher and course

**Impact:** Any signed-in account, portal accounts included, can:
- Create, change or delete teachers' class schedules and class sessions. POST also creates a ClassSession. PUT and DELETE fall through to `ClassSessionModel` when the id is not a Schedule. None of these writes an audit log.
- Rewrite a student's schedule, teacher and course through `POST /api/schedules`.
- Read every active teacher and every student (name, studentId, avatar, email) through `GET /api/admin/teachers/schedule?includeLookups=true`. The paginated rows also carry teacher email and phone.

`GET /api/schedules?studentId=` is also login-only.

**Where:**
- `src/app/api/admin/teachers/schedule/route.js`: GET `:114` (lookups at `:166-169`, `:466-469`), POST `:522`, PUT `:588`, DELETE `:639`
- `src/app/api/schedules/route.js:34` POST upserts the schedule and rewrites the student's `teacherId` and `course` through `updateStudent`. This route does write an audit log.

**Fix:** The Teacher Schedule page is gated by the `teacher-schedule` module (`src/lib/permissions.ts:35`; `src/app/(dashboard)/layout.tsx:99`; `src/app/(dashboard)/admin/page.tsx:946`). Use `getModuleActor(request, "teacher-schedule", read|create|update|delete)` on `/api/admin/teachers/schedule`, and add `recordAuditLog` to its POST, PUT and DELETE. Use `student-crm:update` on `POST /api/schedules`, whose caller is `src/app/(dashboard)/students/page.tsx:2148`. Today only `ScheduleBrowser` calls the admin route, and only its GET. Nothing on the website calls its POST, PUT or DELETE.

#### H11: Dashboard and sales-target data APIs check nothing beyond sign-in

**Impact:** Any signed-in account, portal accounts included, can read:
- the dashboard KPIs
- per-CRM fee totals with CRM staff emails and avatars
- per-student names with monthly fee, paid and due
- every student's attendance row with email, phone and avatar. This reply skips the photo rule and has no limit cap. No website page calls this route.
- team and per-rep sales targets plus the sales user list (email, role, avatar)

The website's main dashboard also shows these sections to every role.

**Where:**
- `src/proxy.ts:77-90` only asks for a token.
- `src/app/api/dashboard/stats/route.js`
- `src/app/api/dashboard/crm-stats` (`src/queries/dashboard-queries.js:579-590`)
- `src/app/api/dashboard/monthly-fee-stats` (`src/queries/dashboard-queries.js:740-755`)
- `src/app/api/dashboard/attendance/route.js:25-27` (`src/queries/dashboard-queries.js:433-461`)
- `src/app/api/admin/sales-target/route.js:46-79` GET resolves the caller only to set `canEdit` (`src/queries/sales-target-queries.js:109-117`).
- `src/app/(dashboard)/admin/page.tsx:1539-1548` renders the sections with no permission check.

**Fix:**
- Add `getModuleActor(request, "dashboard", "read")` to the four `/api/dashboard` routes. Wrap the attendance reply in `photoSafe` and cap its limit.
- `permissions.ts` has no sales-target module. `GET /api/admin/sales-target` also feeds the staff portal home: `src/app/(staff)/staff/page.tsx:221` renders `SalesTargetSection` for every staff account. A `getModuleActor` gate would break `/staff`, because it refuses the `staff` role (`PORTAL_ROLES` in `src/lib/module-access.ts:35`). On this route, refuse the student and teacher roles instead. Non-editors (`checkUserSalesTargetPermission` false) should get only their own row and the team totals, not the per-rep list.
- On the website, hide each dashboard section the viewer cannot read.

### H14: Website shows female teachers' and students' photos to viewers without `female-photos` (five replies skip `photoSafe`)

**Impact:** Office users who lack `female-photos` see female photos in five places on the website:
- the teacher Salary History dialog
- the Finance transaction dialog, which shows the student's photo after Print, an MR/status change or an edit
- CEO Requests, right after a response is saved. Only a `manager` role without `female-photos` is affected, because the route admits only admin, super-admin and manager, and admins always pass.
- the teacher Schedule browser, which draws the teacher photo. Student avatars are in the JSON but are not drawn.
- the Free Teacher Finder

**Where:**
- `GET /api/teachers/[id]/salary-history` (`src/app/api/teachers/[id]/salary-history/route.js:16`) is unwrapped and selects avatar and gender (`src/queries/admin-salary-queries.js:62`). `src/app/(dashboard)/teachers/page.tsx:4706-4711` and `:4726-4733` store it, and `:4817-4819` draws it. This route is also open without sign-in (C2), and its reply includes the PaymentInfo record (`admin-salary-queries.js:69-70`), email and phone.
- `PUT /api/payments/[id]` returns `getPaymentById` unwrapped (`src/app/api/payments/[id]/route.js:146-148`); GET at `:14` is wrapped. The reply carries `student.avatar` (`src/queries/payment-queries.js:234`) and `teacherInfo.avatar` (`:180`). `src/app/(dashboard)/finance/page.tsx:129-130`, `:311` and `:334` pass it to `_components/transaction-dialog.tsx`, which draws the student photo (`:116`) and shows the teacher by name only (`:124`). PUT is also reachable signed out (C6).
- `PATCH /api/admin/ceo-requests` returns `populate("teacherId", "avatar")` unwrapped (`src/app/api/admin/ceo-requests/route.js:126-130`). `src/app/(dashboard)/ceo-requests/page.tsx:168-169` stores it and `:319-321`, `:392-394` draw it.
- `GET /api/admin/teachers/schedule` is unwrapped: teacher avatars at `:238`, `:251`, `:292`; student avatars at `:263-270`, `:339`, `:389`; lookups at `:168-169`, `:468-469`. `src/components/dashboard/teacher-schedule/ScheduleBrowser.tsx:347-349` draws the teacher photo.
- `/api/admin/teachers/schedule/availability` sends the raw avatar (`:145`, `:249`) and no gender. `src/components/dashboard/teacher-schedule/FreeTeacherFinder.tsx:58-61`, `:496` and `:616` draw it. The route refuses teacher and student roles but nothing else.

**Fix:** Wrap each reply in `photoSafe(request, body)`. That is enough for availability too, because `applyPhotoRule` matches photos by URL and does not need gender. Salary-history and payments also need the sign-in and permission checks from C2 and C6.

### H16: Photo rule only strips fields named `avatar`, so female teachers' NID/birth-certificate images go to every viewer

**Impact:** Female teachers' NID or birth-certificate pictures reach every viewer, and while C2 is open they also reach signed-out callers. The website edit dialog hides the image only through the live gender select, so switching the select to male reveals the document.

**Where:**
- `src/lib/photo-access.ts:47` clears only keys matching `/avatar/i`.
- `nidOrBirthCertificatePicture` is returned by `GET /api/teachers` (full documents, `src/queries/teacher-queries.js:90-95`) and `GET /api/teachers/[id]` (`src/queries/teacher-queries.js:166`).
- The website hides it client-side only: `src/app/(dashboard)/teachers/page.tsx:1539`, `:1903`, `:3534`.

**Fix:** Extend `applyPhotoRule` to cover `nidOrBirthCertificatePicture`, or a list of private-image keys. Show the document only to roles that need it.

### H17: Salary hub counts teacher bonus and deduction twice in net pay

**Impact:** The row amount, the history and the "Net Disbursable" total show the wrong teacher pay. A record generated as 800 + 200 bonus − 100 deduction showed ৳1,000 instead of ৳900.

**Where:**
- `src/app/api/admin/salary/route.js:196` and `:289` compute `netAmount: Number(s.calculatedAmount || s.baseValue || 0) + Number(s.bonus || 0) - Number(s.deduction || 0)`.
- `calculatedAmount` already includes bonus and deduction, whether it comes from the hub's Calculate Salary (stored at `:539`, `:551`) or from the Teacher Salaries form.
- On the test server the sheet said "Net Calculated Payout ৳900", but the row showed ৳1,000.

**Fix:** Use `calculatedAmount` as net when it is set. Add bonus minus deduction only to `baseValue`, when `calculatedAmount` is missing. Put this in one shared helper used by both lines.

### H18: Percentage-based teacher rates are added up and shown as taka

**Impact:** For teachers paid a percentage per student, the rate (e.g. 40, 35, 50) is treated as money:
- The salary hub's "Total Gross" adds it as taka.
- Teacher Payment Info shows it as "Total Gross" and "Net Amount".
- The teachers PDF "Total Salary" adds percentages and taka together.
- The salary ledger and statement show "Base ৳35" for a 35% record.

The totals finance relies on are therefore wrong.

**Where:**
- `src/app/api/admin/salary/route.js:339`: `totalGross += Number(s.baseValue || 0)`, where `baseValue` is the % rate for per-student-percentage teachers
- `src/app/api/admin/teacher-payment-info/route.js:34` uses `teacher.salary` as gross and net
- `src/app/(dashboard)/teachers/page.tsx:191` (PDF "Total Salary"), `:5155` (ledger), `:4571` (statement)

**Fix:** Sum only taka amounts (`calculatedAmount` or net) in money totals. Show percentage rates with a % sign, and keep them out of totals and currency formatting.

### H19: Payroll net pay leaves out the deduction on create, and editing bonus or basic salary does not change gross or net pay

**Impact:** The pay slip and payroll totals no longer add up. After the bonus was changed from 321 to 500, the slip printed Basic 12,321 + Bonus 500 − 0 = Net 12,642. A new payroll also leaves the deduction out of net pay: Basic 13,579 with Deductions 79 was stored as Net 13,579 instead of 13,500. The website form sends exactly this payload, so every payroll created with a deduction overstates net pay by that amount.

**Where:**
- `src/queries/staff-queries.js:247-257`: `updatePayroll` recomputes net only from the stored `grossSalary` and `totalDeductions`, and never rebuilds gross from its parts. Observed: `grossSalary` and `netSalary` stayed at 12,642.
- `POST /api/staff/payroll` (`src/app/api/staff/payroll/route.js:29`) calls `createPayroll` (`src/queries/staff-queries.js:229-245`). It stores the sent `totalDeductions` (`:240`) but computes net as gross minus the sum of the breakdown deduction fields (`:235-236`, `:241`). The form sends only `basicSalary`, `performanceBonus` and `totalDeductions` (`src/app/(dashboard)/staff-management/payroll/page.tsx:148-153`), so that sum is 0.

**Fix:** On create and on every update, rebuild gross = basic + allowances + bonus, and total deductions, then net = gross − deductions. Use one helper for both, and count a sent `totalDeductions` when no breakdown is sent.

### H20: Every new student's current month is recorded as PAID on creation

**Impact:** Adding a student with a monthly fee marks that month's fee as collected (status completed, paid now), even when no money was taken. Finance and dashboard revenue are inflated, and the student is never chased for that month. `POST /api/students` is public (C3), and the public `/student-registration` page sends a `monthlyFee` that the registrant types in, then shows "Completed (৳…)". So any signed-out visitor can create completed fee payments of any amount.

**Where:**
- `createStudent` (`src/queries/student-queries.js:673-710`) creates a pending monthly-fee invoice.
- `src/app/api/students/route.js:145-150` finds that pending invoice and flips it to completed with `paidAt = now` (`:171-176`). `paymentMethod` stays `"other"`. The comment at `:135` says "pending invoice", so the code contradicts its own intent.
- The new-document branch (`:152-170`, note "(Completed on registration)") runs only if `createStudent`'s invoice failed.
- Public registration: `src/app/(auth)/student-registration/page.tsx:213`, `:342`

**Fix:** Delete the flip block in the route and keep `createStudent`'s pending invoice. Mark it paid only when an office user records a real payment (amount and method). Ignore `monthlyFee` and `admissionFee` from unauthenticated registrations.

### H21: Rate limiter is keyed on a raw header and shared by all limiters (login brute force, offices blocked)

**Impact:**
- On hosts where the first `X-Forwarded-For` value is client-controlled, such as nginx-style proxies that append to it, login brute-force protection is bypassed by sending a different value on each try. On Vercel the platform overwrites the header, so this part does not apply there.
- Where no proxy sets either header (a direct node server, local use), every client shares the bucket `unknown_ip`. One person can then block logins and registrations for everyone.
- Logins and student/teacher creations use up each other's quota, the window is fixed rather than sliding, and there is no per-account failed-login limit.
- An office on one public IP gets "Too many requests" after two or three student adds.
- On serverless or multi-instance hosting, each instance has its own Map, which weakens the limiter further.

**Where:**
- `src/lib/rate-limit.js:6`: one module-level Map for every limiter, keyed by the raw string passed in (`:10-27`). The window is deleted by a `setTimeout` after the first hit, and the `max` option is unused.
- `src/app/api/auth/login/route.js:15-19` (10/min; no per-account limit at `:36-60`), `src/app/api/students/route.js:65-70` (3/min) and `src/app/api/teachers/route.js:40-44` (3/min). All three use the unprefixed first `x-forwarded-for` value or `unknown_ip`.
- `src/lib/password-reset.ts:66-67` notes the sharing and prefixes its key.
- Tested: 1 login plus 2 creates from one `X-Forwarded-For` value, and the 3rd `POST /api/students` got 429.

**Fix:** Prefix keys per limiter (`login:${ip}`). Take the client IP from the hosting platform's trusted header, not the raw first `X-Forwarded-For` value. Add a per-account failed-login limit. Drop or raise the per-IP cap for signed-in office users who create students or teachers.

### H22: Hard-coded Cloudinary API secret and personal Gmail address used as fallbacks in source

**Impact:** Anyone who can read the source or its git history can use the Cloudinary secret to upload or delete any academy media. If the mail env vars are missing in production, mail goes out from a personal mailbox.

**Where:**
- `src/utlis/cloudinary.js:5-7` fall back to a hard-coded cloud name, API key and API secret when the env vars are missing.
- `src/utlis/mail.js:14` and the `fromEmail` lines `:98`, `:124`, `:183`, `:218`, `:248`, `:267`, `:388` fall back to a hard-coded personal Gmail address.

**Fix:** Remove the fallbacks and fail at startup if the env vars are missing. Rotate the Cloudinary API secret now, because it is in git history.

---

## Medium

### H6: Lead routes never check the `student-crm` permission

**Impact:** Any office account with a custom role, and staff portal accounts, can list, create, edit, re-status and reassign leads and log follow-ups through the API. That holds even with only `student-crm:read` or no `student-crm` at all. Teachers and students are already refused, so only staff accounts can misuse this, not outsiders. The website lead page shows those controls with no create/update gate and no read-only notice. The reverse case also fails: a custom role whose Role document holds `*` sees Delete and then gets 403.

**Where:**
- `src/lib/lead-access.ts:24-43`: `getLeadActor` blocks only the teacher and student roles. It is used by `src/app/api/leads/route.ts:16`, `:45`, `src/app/api/leads/[id]/route.ts:13`, `:28`, `:55` and `src/app/api/leads/check/route.ts:10`.
- `src/lib/lead-access.ts:46-56`: `isLeadAdmin` reads `*` only from `UserModel.permissions`. But `src/app/(dashboard)/lead/page.tsx:382-387` uses session permissions, which `/api/auth/me` fills from `RoleModel` (`src/app/api/auth/me/route.js:93-98`).
- The sidebar entry uses `student-crm` (`src/app/(dashboard)/layout.tsx:86`).

**Fix:** Make lead-access resolve the role the way `getModuleActor` does. Require `student-crm` read for GET, create for POST, update for PUT/PATCH and delete for DELETE, and read `*` from the Role document. Gate the lead page controls the same way. `getModuleActor` refuses the `staff` portal role. Only the dashboard calls `/api/leads`, so that is acceptable, but StaffModel accounts will lose access they have today.

### H12 / M21: `/api/notifications` returns everyone's newest 50 notifications to any signed-in account, and its mark-read call always fails

**Impact:** Any signed-in account (student, teacher, staff) reads notifications meant for other people. The only writer to this collection is `createTask`, so what leaks is task-assignment notes: title, priority, assigner name, due date, recipient user ids, and a link carrying the task id (`/tasks?taskId=...`). That id is what makes H13 usable. PUT tries to mark any id read for `"system_admin"` with no check, and always fails with 500 because `readBy` holds ObjectIds. No website or app code calls this route; the portals use `/api/portal-notifications`.

**Where:**
- `src/app/api/notifications/route.js:9-12`: `NotificationModel.find().sort({createdAt:-1}).limit(50)` with no recipient filter or role check
- `src/app/api/notifications/route.js:19-29` PUT, with `$addToSet: { readBy: "system_admin" }` at `:24`; `src/model/notification-model.js:29` (`readBy: [ObjectId]`)
- `src/queries/notification-queries.js:7-37`: the per-user `getAllNotifications` and a correct `markAsRead` exist but are unused
- `src/queries/task-queries.js:524-537`: task notes created with `recipients: [assignee]`
- `src/components/notifications/NotificationBell.tsx:62`, `:118` use `/api/portal-notifications`

**Fix:** Delete the route, or keep it for office users only (`getModuleActor` with `notifications`), filter it by the caller's id through `getAllNotifications`, and mark read with the caller's own ObjectId only for notifications addressed to them. See L1 for the header bell link.

### H13: Any signed-in account can read, comment on and tick the checklist of any task

**Impact:** Anyone with a task id can read the task with its comments, post comments and tick checklist items, even if they are neither the assignee nor the creator. Ticking every checklist item also moves the task to `under_review`. Student accounts pass too. The task list itself is scoped, so a task id is needed, but H12's notification links supply recent ones. Comments are posted under the caller's own name, so they are not spoofed. On its own this exposes internal task details; together with H12 it is worse. (C5's unverified-token problem also applies to every task route.)

**Where:**
- `src/app/api/tasks/[id]/route.js:10-31` GET calls `getTaskById` (`src/queries/task-queries.js:420`) after only a sign-in check.
- `src/app/api/tasks/[id]/comments/route.js:7-25` → `addTaskComment` (`task-queries.js:720-742`): no membership check
- `PATCH /api/tasks/[id]/subtasks` → `toggleSubtask` (`task-queries.js:687-715`; auto `under_review` at `:700-711`): no membership check
- PATCH `/api/tasks/[id]` does check membership for every change (`updateTask`, `task-queries.js:553-562`), and DELETE checks at `:752-758`.

**Fix:** Allow these only for the assignee, the creator and task managers, reusing the assignee/creator/`canUserAssignTask` check from `updateTask`.

### H15: Raw female photo URLs are sent in many other API replies

**Impact:** Accounts without `female-photos` receive female teachers' and students' photo URLs in these replies, readable by anyone who inspects the response. No screen draws most of them today.

**Where:**
- `GET /api/admin/sms/recipients` (`src/app/api/admin/sms/recipients/route.ts:34` selects avatar, `:49` returns it). Only Bulk SMS permission holders can call it.
- `GET /api/dashboard/attendance?type=list` (`src/app/api/dashboard/attendance/route.js:25-27`, `src/queries/dashboard-queries.js:433-453`). Any signed-in account can call it (H11).
- `PUT /api/students/[id]` (`route.js:110`), `POST /api/students/[id]/teacher-history` (`route.js:194-198`, `:226-230`, the full `student.toObject()`) and `PUT /api/teachers/[id]` (`route.js:42`). These are also reachable signed out (C2, C3), and the two student routes also return the password hash (C4).
- `POST`/`PATCH /api/admin/teacher-salary` (`src/queries/admin-salary-queries.js:208-210`, `:243-247`)
- `POST`/`PUT /api/admin/teachers/schedule` (`:571-577`, `:609-628`)
- Leads: `USER_FIELDS` (`src/lib/leads.ts:47-53`) and `crmAgents` (`src/lib/leads.ts:227`). This matters when a teacher's User document holds the teacher's photo, which `src/app/api/teacher-portal/profile/route.js:211`, `:224` copies there.
- Audit log, at rest only: course, teacher-salary, student and teacher change records store avatars in `changes`. Their only readers, `GET /api/admin/audit-logs` (`route.js:40`) and system-health (`route.js:31`), are limited to admin and super-admin, who have `female-photos` anyway.

**Fix:** Wrap the remaining replies in `photoSafe`, or drop `avatar` from selects that no client uses (SMS recipients, leads). Stripping avatars from audit-log changes is optional tidying.

### L18: `/api/feedback` is readable by any signed-in account; other routes skip the photo rule but do not leak with today's data

**Impact:**
- `/api/feedback` has no check beyond the proxy's sign-in. Any student, teacher or staff account can read every feedback document: student full name, teacher name and email, ratings, and the free-text `comments`, `likeMost`, `couldImprove` and `issuesConcerns`.
- Task replies and assignee lists, the HR employee/attendance lists and the dashboard chart do not use the photo rule. Today they send no female photos, but they would in two cases. One is a teacher's photo reaching a User account, which the teacher profile route does. The other is a teacher commenting on a task: the comment stores the commenter's avatar, the commenter can be a Teacher, and the comments route has no task-access check. So any teacher who knows a task id can plant her own photo URL, and staff then receive it unfiltered. `createTask` also takes `assignedTo.avatar` from the request body.
- The HR lists were left unwrapped on purpose after a check of the live data. E-applications return no avatar at all.

**Where:**
- Feedback: `src/app/api/feedback/route.js:15-84`, `src/model/feedback-model.js`
- Tasks: `src/queries/task-queries.js:778-799` (`getAssignableUsers` returns each User's avatar), `:733` (`userAvatar` from the actor), `:465` (`assignedTo.avatar` from the body); `src/lib/server-auth.js:112-118` (the actor can be a Teacher); `src/app/api/teacher-portal/profile/route.js:207-212`
- HR: `src/queries/employee-queries.ts:30`, `:94`; `src/queries/attendance-queries.ts:134`, `:158`, `:168`; `src/queries/attendance-month-queries.ts:20`, `:108`
- E-applications: `src/queries/application-queries.ts:57-58` (`ROW_FIELDS`, no avatar)
- `src/app/api/dashboard/stats/route.js:28-34` (`?type=chart`): counts and revenue sums only; it has no permission check (H11)

**Fix:** Give `/api/feedback` the module permission check that the Feedback page uses. Add a task-access check to the comments route (H13). Wrap the task and HR replies in `photoSafe` when convenient. It is not free: `photoSafe` does a `getModuleActor` lookup, and for viewers without the right it runs two queries over female teachers and students with photos on every call. For the header and token trust problems on these routes, see C5.

### Time zone: academy time (UTC+6) is not used consistently (M1, M2, M3)

The repo sets no `TZ` anywhere: not in `package.json` or `next.config.ts`, and there is no Dockerfile or `vercel.json`. Code that uses the server clock, `toISOString()` or zone-less date strings therefore depends on where the server or the browser runs.

#### M1: Server works out "today" and "this month" in its own time zone (or UTC) instead of academy time

**Impact:** On a UTC server every "today" and "this month" figure is shifted by 6 hours. This affects class lists, sales targets, dashboard KPIs and charts, the monthly-fee current month and trend, the leads "Today" filter, the teacher date filter and System Health. Classes between 00:00 and 05:59 Dhaka time count on the previous day. The System Health hourly chart shows 10:00 activity as 04:00 on any host. On a server west of UTC, `new Date("YYYY-MM-DD")` followed by `setHours` even lands on the wrong day.

**Where:**
- `src/app/api/admin/classes/route.js:48-74` and `src/app/api/admin/classes/realtime/route.js:35-50`: day and month bounds built with `setHours` and `new Date(y, m, ...)`
- `src/app/api/reports/teacher-activity/route.ts:24-35` (date-fns `startOfMonth`/`endOfMonth`, local time), `:108` (`$dateToString` with no timezone)
- `src/queries/sales-target-queries.js:11-14` (`getDayBounds`, despite its "Bangladesh Time" comment), `:77-81` (month bounds), `:147-148` and `:166-172` (default window)
- `src/queries/dashboard-queries.js:19-20` (KPIs), `:85-108`, and `$year`/`$month`/`$dayOfMonth` at `:125`, `:135`, `:166`, `:180` (chart buckets in UTC). The monthly-fee functions already use UTC+6 bounds (`:517`, `:631`, `:764`), but their "now" month, the trend months (`:761`) and `isCurrent` (`:832`, `:849`) come from the server clock.
- `src/lib/leads.ts:123-133` (`dayBoundary`)
- `src/queries/teacher-queries.js:39-49` (startDate/endDate filter with `setHours`)
- `src/app/api/admin/system-health/route.js:94-98` ("Today" at server midnight), `:117` (`$hour` of `createdAt`, in UTC)

**Fix:** Use one academy-time helper everywhere. The code already has `dhakaDate` (`src/lib/attendance-config.ts:313`), `dhakaInstant` (`src/lib/hr-input.ts:29`) and `academyMonth` (`src/lib/salary-report.ts:187`). Pass `timezone: "+06:00"` to `$dateToString`, `$hour`, `$year`, `$month` and `$dayOfMonth`.

#### M2: Zone-less date/time strings from website forms are parsed in the server's time zone

**Impact:**
- Leads trial time: the form sends a datetime-local value with no zone. The edit form fills the field with the UTC clock and always resends it. On a UTC+6 server, every edit-save moves the trial time 6 hours earlier. On a UTC server, a 15:00 entry is stored as 15:00Z (21:00 Dhaka) and then stays there.
- Student timestamp overrides: the super-admin edit form always sends `createdAt` and `updatedAt` as browser-local `YYYY-MM-DDTHH:MM`. Seconds are lost on every super-admin save. With a Dhaka browser on a UTC server, both values also move +6 hours on each save. Because the custom-timestamp path sets `timestamps: false`, `updatedAt` never advances on those saves.
- Audit logs: date-only strings are always parsed as UTC midnight, on every server. "From" therefore starts at 06:00 Dhaka, missing 00:00-05:59 of the first day, and "to" ends at 06:00 Dhaka on the chosen day, missing most of the last day.

**Where:**
- `src/app/(dashboard)/lead/page.tsx:723`, `:784` (send), `:756-758` (edit form, `toISOString().slice(0,16)`); `src/lib/leads.ts:359`, `:461` (`new Date()`)
- `src/app/(dashboard)/students/page.tsx:965-966`, `:1041-1042`, `:1086-1091`; `src/queries/student-queries.js:794-807` (parse), `:810-812` (`timestamps: false`)
- `src/app/(dashboard)/audit-logs/page.tsx:221-222`, `:346-348`; `src/app/api/admin/audit-logs/route.js:66-67`

**Fix:** Send explicit `+06:00` values from the forms (or a date plus a clock time) and parse them with `dhakaInstant` on the server. Treat bare "from"/"to" dates as the start and end of that academy day. Send the timestamp overrides only when they were changed, and keep seconds when the date is not changed.

#### M3: Website pages turn local dates into UTC with `toISOString()`

**Impact:**
- The Classes page uses yesterday's date between 00:00 and 05:59 Bangladesh time. The page opens in month view, but this date still drives the day aggregates and the `dayName` the API returns.
- The sales target form shows a stored 18:00Z `from_date` as the previous day. Its fallback defaults and its First 15 / Second 15 / Full month presets build local-midnight dates and pass them through `toISOString`. In a UTC+6 browser every preset therefore shows a day early (for example, the last day of the previous month through the 14th), and those wrong dates are saved.
- Every save of a notice that has an expiry moves the expiry 6 hours earlier. This happens in the browser, whatever the server's zone.

**Where:**
- `src/app/(dashboard)/classes/page.tsx:1964` (`new Date().toISOString().split("T")[0]`)
- `src/components/dashboard/SalesTargetForm.tsx:28-37`, `:71-76` (fallback defaults), `:89-103` (presets), `:112-116` (`parseSafeISO`)
- `src/app/(dashboard)/notices/page.tsx:56` (shown in UTC), `:87` (re-parsed as local time)

**Fix:** Format dates in academy time (`dhakaDate`, or an `Intl` formatter with `timeZone: "Asia/Dhaka"`) instead of `toISOString().slice()`.

### M5: Staff list drops Staff records: Edit, Reset Password and Delete fail for every row, and payroll shows no names

**Impact:**
- On Staff Management, Edit, Reset Password and Delete answer 404 for every listed row.
- A newly added staff member never appears in the list.
- Payroll created from the form shows "—" for names, because the staff picker hands over User ids.

**Where:**
- `src/queries/staff-queries.js:45-65` fetches Staff rows and then builds `let combined = [ ...mappedUsers];`, so only User rows are listed (source `user_account`, ids shown as `USR-xxxx`).
- The `[id]` routes look only in `StaffModel` (`src/queries/staff-queries.js:78-80`, `src/app/api/staff/[id]/password/route.js:21`), so they answer 404 "Staff not found".
- `POST /api/staff` creates a Staff document (201) that the list never shows.
- The payroll picker uses `/api/staff?limit=1000`, which returns User ids, but `StaffPayroll.staff` references Staff, so the `getPayroll` populate (`staff-queries.js:209`) returns `staff: null`.

**Fix:** Return both Staff and User rows with their source, and route edit, delete and password calls to the right model. Make payroll reference the right collection (`refPath`, or one consistent id type).

### M6: Calculate Salary for staff and "Undo Pay" always fail with 500

**Impact:** The salary hub can never create a staff payroll, and a paid staff row can never be set back to unpaid.

**Where:**
- `src/app/api/admin/salary/route.js:563-585` creates `StaffPayroll` with no `grossSalary` and with status `approved`. The enum is `pending|processing|paid|on-hold` (`src/model/staff-payroll-model.js:170-172`). Result: 500 "grossSalary: Path `grossSalary` is required., status: `approved` is not a valid enum value".
- PATCH `:631` maps every non-paid status to `approved`, so Undo Pay also returns 500.

**Fix:** Set `grossSalary` (basic + bonus), and use `pending` for unpaid in both places, mapping statuses onto the enum.

### M7: Payroll PDF, Excel and CSV bank columns are always "—"

**Impact:** Bank Name, Branch, Routing No and Account No are blank on every payroll export, so the sheet cannot be used for bank transfers.

**Where:** The `getPayroll` populate select `"fullName department designation avatar staffId basicSalary"` (`src/queries/staff-queries.js:209`) leaves out payment info. The Staff model has no `paymentInfo` field; bank data lives in PaymentInfo. All 5 October rows on the test server had every bank column blank.

**Fix:** Join PaymentInfo by staff or user id, as `GET /api/admin/salary` does, when building the payroll and its exports.

### M9: Salary hub decides "admin" differently in GET and POST, so a custom full-access role saves bank details onto its own record

**Impact:** A custom role holding `*` is shown the admin employee picker. When it saves an employee's payment info, the server silently writes the details onto the caller's own record, or answers 404 "Employee record not found".

**Where:**
- `src/app/api/admin/salary/route.js:51-54` (GET) counts Role permissions containing `*` as admin.
- `:393` (POST) accepts only `admin` and `super-admin`. `:414-417` replace `employeeId` with the caller's id for non-admins.
- The website shows the picker at `src/app/(dashboard)/salary/page.tsx:898-949`.

**Fix:** Use one module-permission rule for `isAdmin` in GET and POST, and return 403 instead of silently retargeting.

### M11: `Student.enrolledCourses` stores Enrollment ids (not course ids) and is never cleaned up, so course filters miss students

**Impact:** "Open in Student Directory" and the course filter on `/api/students` (and the export) miss some students added through "Enroll Student": those who already had a different primary course when they were enrolled. The course card also counts the Enrollment collection, so it can show more students than the directory filter. Deleting a course leaves stale Enrollment ids on students.

**Where:**
- `src/queries/course-queries.js:252`: `$addToSet: { enrolledCourses: enrollment._id }`. The field references `Enrollment` (`src/model/student-model.js:50-55`).
- `src/queries/course-queries.js:254-256` sets `student.course` only when it is empty.
- `src/queries/student-queries.js:276-282` matches `courseId` against `course` or `enrolledCourses`, and `enrolledCourses` never holds course ids.
- `src/queries/course-queries.js:226-231`: `deleteCourse` deletes the enrollments without `$pull` from `Student.enrolledCourses`.
- Course counts: `course-queries.js:65-99`, `:140-151`, `:260-274`. Directory link: `src/app/(dashboard)/courses/page.tsx:438`.

**Fix:** Filter by course through `EnrollmentModel` (or store course ids consistently), and `$pull` the ids from students when a course or enrollment is deleted. Migrate existing data.

### M12: Course language "Bangla" or "Arabic" makes course creation fail

**Impact:** Creating or saving a course whose language is Bangla or Arabic fails. The form's placeholder ("e.g. English, Arabic") invites exactly that.

**Where:** `src/model/course-model.js:24` has a `language` field, and `:63` has a text index on title/description. MongoDB uses a field named `language` as the text-search language override, so unsupported values fail with error 17262 (seen on the test server).

**Fix:** Set `language_override` to an unused field name (or `default_language: "none"`) on the text index, and rebuild the index.

### M14: No admin screen approves student certificates, so certificates stay locked

**Impact:** The student portal keeps certificates locked until they are approved, but no website page can approve them, so students never receive their certificates.

**Where:** `PATCH /api/students/[id]/certificate` (`src/app/api/students/[id]/certificate/route.js:8`) exists, but no dashboard page calls it.

**Fix:** Add approve/revoke to the student detail screen, gated by `student-crm:update`, together with the server check from C3.

### M16: Deleting the newest student hands its Student ID and generated email to the next student

**Impact:** Over time two different people end up with the same Student ID and login email (`STUM1120260025` was reused on the test server). This confuses records, payments and logins.

**Where:** `src/model/student-model.js:100-131` generates the next id from the last existing id plus 1.

**Fix:** Use a counter document, as the finance TXN/INV ids now do, so ids are never reused.

### M17: Old local phone numbers ("017…") block saving a student edit

**Impact:** Students stored with local Bangladeshi numbers cannot be edited until someone retypes the number in international form.

**Where:** `src/app/(dashboard)/students/page.tsx:1061-1069` rejects any phone or WhatsApp number that fails `isValidPhoneNumber` (international only). The same check is in `src/app/(dashboard)/students/add/page.tsx:301-310`.

**Fix:** Normalise local BD numbers to `+880` before validating (`src/lib/lead-phone.ts` already folds them), or skip validation when the number is unchanged.

### M18: Students page ignores `?courseId` and `?page` in its URL

**Impact:** The courses page's "Open in Student Directory" link shows all students, which reads as if they were all in the course. A `/students?page=N` link always lands on page 1.

**Where:**
- `src/app/(dashboard)/students/page.tsx:3320-3329` never reads `courseId`, and `fetchStudents` (`:3448-3460`) never sends it, although the API supports it (`src/app/api/students/route.js:47`). The link is at `src/app/(dashboard)/courses/page.tsx:433-434`.
- The search-debounce effect (`students/page.tsx:3401-3407`) runs on mount and calls `setPage(1)`, discarding the page param read at `:3329`.

**Fix:** Read `courseId` into the filters and send it to the API. Skip the debounce reset on the first run.

### M19: Tasks page ignores every query string, so dashboard and notification links open the unfiltered list

**Impact:** These links all land on the default "My Assigned Tasks" view:
- "Manage in Hub" for a person
- task search links
- the "My tasks" and "Delegated" shortcuts
- notification links to one task

**Where:** `src/app/(dashboard)/tasks/page.tsx` has no `useSearchParams`. The links are `/tasks?assignedTo=` (`src/components/dashboard/TaskOverviewSection.tsx:703`, `:776`, `:959`), `/tasks?search=` (`:752`, `:923`), `/tasks?scope=` (`src/app/(dashboard)/admin/page.tsx:1149-1150`) and `/tasks?taskId=` (`src/queries/task-queries.js:533`).

**Fix:** Read `assignedTo`, `search`, `scope` and `taskId` on load, apply them as filters, and open the task when `taskId` is given.

### M20: Task lists show wrong items and counts

**Impact:**
- For users who cannot assign tasks, the Urgent and Overdue tabs show exactly the "My Assigned Tasks" list.
- The comment count on task cards never goes above 3. The task drawer refetches the full task, so its count is right.
- "Due Date & Time" saves only a date. That date is read as UTC midnight, so a task becomes overdue at 06:00 Bangladesh time on its due day.
- The dashboard's "My Tasks Only" toggle does nothing until the search, status filter or sort changes.

**Where:**
- `src/app/(dashboard)/tasks/page.tsx:338`: `if (activeTab === "my-tasks" || !isAssigner)` sends `scope=my-tasks` for non-assigners, while the Urgent and Overdue tab buttons (`:784-806`) show for everyone.
- `src/queries/task-queries.js:198` (`.slice("comments", -3)`); the card badge shows `task.comments.length` (`tasks/page.tsx:1064-1067`); the drawer count is at `:1772`.
- `tasks/page.tsx:1391` (label) over `<input type="date">` at `:1394`
- `src/components/dashboard/TaskOverviewSection.tsx:236`: the `useMemo` deps are `[data?.userStats, searchUser, statusFilter, sortBy]`, missing `scope`. The toggle is at `:514-523`.

**Fix:** Apply the Urgent/Overdue filters for all scopes (or hide those tabs for non-assigners). Count comments with `$size`. Store date plus time in academy time. Add `scope` to the `useMemo` dependencies, and for correctness `currentUser` and `data?.isAssigner` too.

### M22: Main dashboard opens for roles without `dashboard`, and such roles are never sent to their own pages

**Impact:** Every office role can open `/admin` without `dashboard` Read, and because of H11 it sees the data. A role without `dashboard` always lands on the full main dashboard after login and is never forwarded to the pages it can use.

**Where:**
- The sidebar "Dashboard" item is `/` (`src/app/(dashboard)/layout.tsx:60`), and `/admin` is in neither `sidebarNavigation` nor `sidebarGroups`. On `/admin`, `activeRoute` is undefined, so `hasPermission()` returns true at `:259`.
- `src/app/(dashboard)/admin/page.tsx` has no permission check of its own; `src/app/(dashboard)/page.tsx` only re-exports it.
- `src/proxy.ts:96-107` redirects `/` to `/admin` for every signed-in office role, and `src/app/(auth)/login/page.tsx:29-36` sends custom roles straight to `/admin`. The dashboard layout therefore never renders on `/`. The "first allowed page" redirect (`layout.tsx:295-310`) and the "Redirecting to your dashboard..." screen (`:574-579`) never run.

**Fix:** Make `/admin` (and `/`) require `dashboard` Read in `hasPermission`. Run the forward-to-first-allowed-page logic on `/admin`. Show a "no pages assigned" screen when nothing is readable.

### Role-name checks instead of module permissions (M23, M24, M25)

These routes compare the caller's role name with a fixed list instead of checking the module permission the sidebar uses. A custom role given the module can open the page and is then refused.

#### M23: System Health, Audit Logs and Visitor Stats accept only the admin role names

**Impact:** A custom role given `system-health`, `audit-logs` or `visitor-stats` sees the pages but always gets "Forbidden". Purge Expired, Purge All Logs and Reset Counter appear even when loading failed, and the server always refuses them.

**Where:**
- Role-only checks: `src/app/api/admin/system-health/route.js:31` GET and `:197` POST; `src/app/api/admin/audit-logs/route.js:40`; `src/app/api/admin/audit-logs/retention/route.js:11`, `:24`, `:66`; `src/app/api/admin/visitor-stats/route.js:33`
- The sidebar offers them by module: `src/app/(dashboard)/layout.tsx:147-152`
- Buttons render in the error state: `src/app/(dashboard)/audit-logs/page.tsx:535-552`, `src/app/(dashboard)/system-health/page.tsx:206-212`

**Fix:** Use `getModuleActor(request, module, action)` instead of the role name. Render destructive buttons only after a successful load and only when the viewer holds update/delete.

#### M24: CEO Requests checks a fixed role list instead of `ceo-requests`, and the list size is unbounded

**Impact:** A custom role given `ceo-requests` in the Role editor opens the page and gets 401, which the website treats as signed out. A large `limit` loads every request at once.

**Where:** `src/app/api/admin/ceo-requests/route.js:14`, `:89` and `:142` check `x-user-role` against `["admin","super-admin","manager"]` and answer 401. The page size is not capped at `:22`.

**Fix:** Use `getModuleActor(request, "ceo-requests", action)`, which answers 403 when refused, and cap the limit at 100.

#### M25: Affiliation page, sidebar and API disagree on who may see it, and the 403 is hidden

**Impact:** Admins holding `*` get through the page gate, but the API refuses them, so they see empty stats and "No CRM affiliates found…" with no error. Roles with `affiliation-links` Read see the menu item and land on "Super Admin Access Only".

**Where:**
- `src/app/(dashboard)/affiliation/page.tsx:103-106` allows role `super-admin` or `*`, but `src/app/api/admin/affiliation/route.js:15-19` allows only `x-user-role` `super-admin`.
- `fetchData` swallows the 403 (`page.tsx:109-123`).
- The sidebar shows it to `affiliation-links` readers (`src/app/(dashboard)/layout.tsx:89`).
- The route reads every User/Staff avatar without the photo rule (`route.js:25-33`). That is harmless only while the route stays super-admin-only.

**Fix:** Pick one rule for the sidebar, page and API, preferably `getModuleActor(request, "affiliation-links", "read")`. Show load errors. Wrap the reply in `photoSafe` if access widens.

### M27: Teacher schedule summary, sorting and start times are wrong

**Impact:**
- The summary tiles ignore filters. A teacher with 0 classes shows "Scheduled classes 21 · Avg 21.0 per teacher".
- "Most classes" and "Fewest classes" do not follow the order of the counts shown.
- Start times can read 09:00 when the real per-day time differs, which disagrees with the availability finder.
- The KPI counts schedules of students who moved to another teacher.

**Where:** `src/app/api/admin/teachers/schedule/route.js`:
- `:465`, `:480` and `:504`: `totalClasses = ScheduleModel.countDocuments({isActive:true})` over the whole database, divided by the filtered teacher count
- `:187-230`: sorts by Schedule documents only, while the displayed count also includes class sessions
- around `:316-327`: uses the top-level `startTime` (default 09:00) and ignores `day_times`

**Fix:** Apply the same filters to the summary counts, sort by the displayed total, read `day_times`, and exclude schedules of reassigned students.

### M29: Deleting a teacher category does not check whether teachers still use it

**Impact:** Teachers can be left pointing at a category that no longer exists. While C2 is open, anyone signed out can do this.

**Where:** `src/queries/teacher-queries.js:356-360`: `deleteTeacherCategory` deletes with no usage check. Found by code reading; not exercised.

**Fix:** Refuse with 409 while teachers use the category, or reassign or unset it first.

### M30: Teachers without an email cannot be edited; the gems search can crash on old records without a `teacherId`

**Impact:** The Add page and the model allow a teacher without an email, but the edit dialog cannot save one until an email is invented. On the gems page, a search can throw a TypeError. It happens only when the typed text does not match a teacher's name and that teacher has no `teacherId`. The pre-save hook gives every teacher saved through Mongoose a `teacherId`, so only legacy or imported records can trigger it.

**Where:**
- `src/app/(dashboard)/teachers/page.tsx:1534`: the edit dialog's email input is `required` inside the form at `:1497`; a missing email loads as `""` (`:1282`)
- `src/app/(dashboard)/teachers/add/page.tsx:486-496` leaves email optional; `src/model/teacher-model.js:37-41` (sparse), `:299-326` (pre-save `teacherId`)
- `src/app/(dashboard)/teachers/gems/page.tsx:54`: `t.fullName.toLowerCase().includes(s) || t.teacherId.toLowerCase().includes(s)`

**Fix:** Make email optional in Edit, as in Add. Use `(t.teacherId ?? "")` in the filter.

### M31: Per-employee attendance and leave routes skip the attendance rules, and old-format times break saving

**Impact:** Through the employee modal, HR can record:
- future days, days outside the 400-day window, or times later than now
- a check-out before the check-in, which is saved as completed with 0 minutes
- overlapping leaves, and leave covering only a weekly-off day (accepted and counted as 0 days)

None of these edits writes HR change history, uses a version check or runs in a transaction. Older records also store times as `h:mm:ss AM/PM` (for example `5:40:00 PM`), and this route cannot parse them. Opening and saving one of those days fails on check-in or silently drops the check-out. All current writers store `hh:mm AM/PM`.

**Where:**
- `src/app/api/hr/attendance/employee/[id]/route.ts`: PUT `:82-222` checks the date format only; DELETE `:228-267` skips history and version; `parseClock` `:20-43`
- `src/app/api/hr/attendance/employee/[id]/leave/route.ts` POST/DELETE use only `isLeaveRange`
- The checked path: `src/queries/attendance-write-queries.ts` (`dateProblem` `:89-93`, `timeProblem` `:100-108`, `writeHrChange`/`inTransaction` `:164-171`) and `src/queries/leave-queries.ts:95-119`
- Time format: `dhakaClock()` (`src/lib/attendance-config.ts:316-317`); device check-ins in `src/app/api/attendance/route.js:16-21`
- The modal (`src/app/(dashboard)/hr/attendence-list/_components/employee-modal.tsx:130-270`) is the only caller. No page calls `POST /api/hr/attendance`, `/api/hr/attendance/[id]` or `/api/hr/leave` (or `/[id]`).

**Fix:** Route the employee modal through the checked routes, or share their validators. Normalise legacy time strings when reading them.

### M32: Editing a past day with no check-out starts as "Present & Completed" at 5:00 PM

**Impact:** A careless Save closes a missing-checkout day at 5 PM and records hours nobody confirmed.

**Where:** `src/app/(dashboard)/hr/attendence-list/_components/employee-modal.tsx:163-164` start the `missing-checkout` state as completed, with check-out prefilled at 5:00 PM. It starts as "Still Working" only for `working`, which happens only today.

**Fix:** Open missing-checkout days with an empty check-out and a "no check-out" state.

### M33: Staff activities: "Blocked" is always empty, notes are lost on save, times use the server clock, duration is never computed

**Impact:**
- The "Blocked" tile is always 0 and its filtered list is always empty. `cancelled` rows have no tile and show as "To Do". All tiles count only the loaded page (30 rows), not the day's total.
- Notes typed in the staff activity tracker are lost on save. The form posts `note`, which is not in the schema, and the admin page shows `a.note`, which never exists.
- Start and end times use the server clock, so on a UTC host they are 6 hours behind Bangladesh time.
- Duration is never computed, because both screens send only `{status}`, so the Duration column always shows "—". An overnight task would give a negative duration, which the schema rejects with a 500.

**Where:**
- `src/app/(dashboard)/staff-management/activities/page.tsx:33` (the "blocked" tile), `:55` (sends `status=blocked`), `:95-98` (30-row limit), `:197`, `:211` (`a.note`), `:84-88`
- `src/model/staff-activity-model.js:62` (enum `todo`/`in-progress`/`done`/`cancelled`)
- `src/app/(staff)/staff/activity-tracker/page.tsx:40`, `:77`, `:296` (posts `note`), `:96-100`
- `src/queries/staff-queries.js:331` (`createActivity`, strict mode drops `note`), `:339-343` (`updateActivity` computes duration only when both times arrive together)
- `src/app/api/staff/activities/[id]/route.js:10-11`, `:15-16` (`new Date().getHours()`)

**Fix:** Use `cancelled` (or add `blocked` to the enum) and count the tiles on the server. Map `note` to `description` in the form or the API, and show `description`. Use academy time. Compute duration from the stored start whenever an end is set.

### M34: Bulk email reports success when every send failed, sends inside the request, and logs a fixed sender

**Impact:**
- A broadcast where every address failed still shows as a success.
- Large broadcasts can time out halfway.
- The log never shows who really sent the email.
- The log list size is unbounded.
- The test email puts the typed address into HTML unescaped.
- A failed SMTP test shows a raw 500 error text.

**Where:** `src/app/api/admin/emails/route.js`:
- `:140-146` return `success: true` with "Bulk email sent: 0 successful, 1 failed."
- `:96-129` send one by one inside the request
- `:114` and `:122` hard-code `sentBy: "System Admin"`
- `:16` has no limit cap
- `:39-44` insert `customEmail` into the HTML unescaped
- `:56-66` rethrow transport errors as HTTP 500

**Fix:** Return `success: false` (or 207) when sends fail, and queue the sends in the background or in batches. Record the real sender, cap the limit, escape the HTML, and map SMTP failures to a clear 502 message.

### M36: Dashboard and sales-target replies are browser-cached, so Refresh and post-save reloads show old data

**Impact:** After a save or a Refresh, figures on the website stay stale for about 40-90 seconds.

**Where:** `GET /api/admin/sales-target` (`src/app/api/admin/sales-target/route.js:72`), `/api/dashboard/crm-stats` and `/api/dashboard/monthly-fee-stats` send `Cache-Control: private, max-age=10-15, stale-while-revalidate=30`. `/api/dashboard/stats` sends `max-age=30, stale-while-revalidate=60`.

**Fix:** Send `no-store` (or `max-age=0`) on these routes, or bust the cache after a save.

### M37: Sales target achievement counts all completed payments, so it can run far ahead of admissions

**Impact:** Achievement is the larger of two numbers: the admission plus monthly fees of students created in the window, and the completed payments in the window. In the organisation view the payments are not limited to the sales team or new students, so monthly-fee collections from existing students count. On the test data, "Today (Daily)" showed Achievement ৳4,500 next to Admission ৳0, Monthly ৳0 and "0 student(s) created today". The custom and monthly windows behave the same way. The individual view counts payments where `processedBy` is that user.

**Where:** `src/queries/sales-target-queries.js`:
- `:196-205` and `:219-228` sum completed payments
- `:238`: `total = Math.max(admission + monthly fee of new students, paymentTotal)`
- `:332-338` (`daily_total`, `custom_total`, `monthly_total`) and `:259-261` (completion percentages)
- `getDayBounds` (`:11-16`) uses server local time (M1).

**Fix:** Measure achievement the same way as the admission figures, or label it as collections.

### M39: Totals and exports are computed from the current page only

**Impact:** The lead CSV export contains only the visible page. The Staff Management tiles and the Email "Delivered/Failed" KPIs show page counts as if they were totals.

**Where:** `src/app/(dashboard)/lead/page.tsx:849` exports the page rows. The Staff Management tiles (`src/app/(dashboard)/staff-management/page.tsx`) count the loaded page. `src/app/(dashboard)/emails/page.tsx:263-265` counts the current page of logs.

**Fix:** Return totals from the server (counts or a `$facet`), and export all matching rows through a server-side export.

### M44: Deleting a student, teacher or task leaves its related records behind

**Impact:**
- A deleted student's payments stay. Finance lists them as "Unknown student" with no Student ID, the CSV/Excel export names them "Unassigned", and they still count in the Finance totals. Because of H20, every student added with a monthly fee already has a completed payment, so deleting such a student always leaves one behind. `INV-2026-062` on the test server is one.
- Deleting a teacher removes only the Teacher document. Students assigned to that teacher keep `teacherId` and an open teacher-history entry. Their rows read "Unassigned" because the teacher is gone, but the Students page's "Assigned" filter still returns them and its "Unassigned" filter leaves them out. The teacher's active schedules stay active and still count in the schedule summary (M27), and the gems record stays. The website deletes after a plain confirm, with no warning about assigned students.
- Deleting a task leaves its "New Task Assigned" notification, which links to a task that no longer exists.

**Where:**
- `src/queries/student-queries.js:843-854`: `deleteStudent` removes the student, its enrollments and its schedules, but not its payments. A payment points to the student (`src/model/payment-model.js:11-16`) and stores no name or Student ID of its own. Display: `src/app/(dashboard)/finance/_components/transactions-table.tsx:104`, `:138`; `src/app/api/payments/export/route.js:45-46`.
- `src/queries/teacher-queries.js:269-273`: `deleteTeacher` only calls `findByIdAndDelete`. Left behind: `Student.teacherId` and the open `teacherHistory` entry (`src/model/student-model.js:39-43`, `:82-91`), active `Schedule` documents (`src/model/schedule-model.js:11-16`) and `TeacherGems` (`src/model/teacher-gems-model.js:52-55`). The "assigned" and "unassigned" filters test only `teacherId` (`src/queries/student-queries.js:320-323`), while the row label comes from the teacher lookup (`:529`). Website: `src/app/(dashboard)/teachers/page.tsx:5589-5595`.
- `src/queries/task-queries.js:747-762`: `deleteTask` deletes only the task. `createTask` made the notification with `link: /tasks?taskId=<id>` (`:524-537`).

**Fix:** Refuse to delete a student who has payments (409), or archive the student instead (`isActive: false` or a status), so payments keep their owner. Refuse to delete a teacher who still has assigned students or active schedules, or unassign them and deactivate the schedules in one transaction; better, set the teacher's status to inactive or terminated. Delete a task's notifications together with the task.

### M45: All schedules leaves out schedules without a student, while the free-teacher finder counts them

**Impact:** A schedule can be saved without a student. The All schedules view drops such schedules from a teacher's day rows and class count, but Find free teacher counts them as booked. On the test server the same teacher showed "1 class on Mon (1h busy)" and appeared in the busy rows of the finder, but "0 classes / week" in All schedules. All schedules therefore shows the teacher free in a slot the finder treats as taken. The website has the same mismatch.

**Where:**
- `src/app/api/admin/teachers/schedule/route.js:310`: `if (!s.student || !s.student._id) continue;`
- `src/app/api/admin/teachers/schedule/availability/route.js:188-192` skips a schedule only when its student is assigned to another teacher. A schedule with no student is counted.
- Student-less schedules are allowed: `POST /api/admin/teachers/schedule` requires only teacher and course (`route.js:528-533`) and saves `student: studentId || null` (`:542`). `student` is optional in `src/model/schedule-model.js:17-21`.

**Fix:** Use one rule in both routes, in a shared helper. Either show student-less schedules in All schedules (labelled, for example, "No student") and count them, or stop counting them in the finder.

### M46: `/api/tasks/users` gives the whole office directory to any signed-in account

**Impact:** Any signed-in account, students and teachers included, gets every active office user and staff member with name, email, role, department, designation and photo. Only task assigners need this list: the website uses it only for the assignee filter and the create form, which only assigners see, and `createTask` refuses everyone else. The photos also skip the female-photo rule (L18).

**Where:**
- `src/app/api/tasks/users/route.js:5-16` checks only that `getAuthenticatedUser` returns someone. For a student token that helper builds a user from the token (`src/lib/server-auth.js:145-153`), and it accepts C5's unsigned token.
- `getAssignableUsers` (`src/queries/task-queries.js:767-821`) returns every active User and every Staff record that is not terminated.
- `src/app/(dashboard)/tasks/page.tsx:320-327` fetches the list for every viewer, but uses it only inside `isAssigner` blocks (`:877-884`) and the create form (`:1333`). The assigner rule is `canUserAssignTask` (`task-queries.js:24-43`), enforced in `createTask` at `:432`.
- Tested: a read-only custom role that cannot assign tasks got 200 with the full list.

**Fix:** Answer 403 when `canUserAssignTask` is false, and fetch the list on the page only when `isAssigner` is true.

### M47: Task stats split one person into several cards

**Impact:** The dashboard Task Overview can show one person as two or more cards, each with part of their tasks. On the test server `sales1` showed as two "Nusrat Jahan" cards (2 tasks and 1 task), while `/api/tasks?assignedTo=<id>` returned all three. Per-person totals, completion rates and overdue counts are then wrong. It happens whenever the person's stored details differ between tasks: a changed photo, name, role or department, or a `userId` stored as an ObjectId on some tasks and as a string on others.

**Where:**
- `src/queries/task-queries.js:273-284`: `getTaskStats` groups by `assignedTo.email`, `name`, `avatar`, `role`, `department` and `userId` together.
- Those are copies taken when a task is created or reassigned (`:460-467`, `:639-646`), from the picker list (`src/app/(dashboard)/tasks/page.tsx:405-412`). `assignedTo.userId` is `Mixed` (`src/model/task-model.js:79-83`), and the task queries already match both the ObjectId and the string form (`task-queries.js:62-67`, `:146-152`).
- The cards: `src/components/dashboard/TaskOverviewSection.tsx:181-236`

**Fix:** Group by the user id alone, converted with `$toString`, and fall back to the lower-cased email when there is no id. Take the name, photo, role and department from the newest task in the group, or from the User record.

---

## Low

### M4: Class monitor fills an empty Scheduled list with classes from any date

**Impact:** When the chosen day or month has no scheduled class, the Scheduled list and its KPI fill with up to 100 scheduled classes from any date. The realtime poll also writes that count into "today scheduled". The realtime route's `completedToday` counts the server's current day whatever date is chosen, but no screen reads it.

**Where:**
- Fallback: `src/app/api/admin/classes/route.js:368-378` and `src/app/api/admin/classes/realtime/route.js:93-105`
- `completedToday`: `realtime/route.js:87-90`
- `src/app/(dashboard)/classes/page.tsx:2174` (KPI uses `scheduledClasses.length`), `:2111` (`summary.todayScheduled`), `:2107-2112` (reads only `counts.inProgress` and `counts.scheduled`)

**Fix:** Return an empty scheduled list instead of the fallback. Fix `completedToday` for the chosen date, or remove it.

### M8: "Mark as Paid" in the salary hub sets no invoice id

**Impact:** Teacher pay marked paid from the hub has no invoice id, unlike pay approved from Teacher Salaries. The invoice id is blank in several places: the Teacher Salaries list, copy and search, the salary-report table and PDF ("—"), and the exports. The voucher still prints, but with a fallback number (`SLIP-YYYYMM-<teacherId>`) that is not unique and differs from the normal format. Neither path creates an accounting entry, because the accounts module does not read TeacherSalary.

**Where:**
- `src/app/api/admin/salary/route.js:615-620` sets only `status` and `paidAt`.
- `approveTeacherSalary` (`src/queries/admin-salary-queries.js:133-164`) also writes `invoiceId`.
- Voucher fallback: `src/app/(dashboard)/teachers/page.tsx:4309-4313`; report PDF: `src/lib/salary-report-pdf.ts:349`

**Fix:** Call the same approve/pay helper from the hub PATCH.

### M10: TeacherSalary has no "per-student-amount" type, so those teachers' records are labelled fixed monthly

**Impact:** The salary record type does not allow `per-student-amount`, so records for teachers paid a fixed amount per student are stored as `monthly`. Depending on the screen or export, they are then labelled "Fixed Monthly", "Fixed monthly", "Monthly Flat" or "Monthly Fixed". The admin enters the amount, so pay is right; the type and labels are wrong.

**Where:**
- `src/model/teacherSalary-model.js:16-18`: `["monthly", "per-student-percentage"]`, while `src/model/teacher-model.js:187-191` also allows `"per-student-amount"`
- Both forms offer only two types (`src/app/(dashboard)/teachers/salary/page.tsx:905-906`). The hub's `generate_salary` defaults to `monthly` (`src/app/api/admin/salary/route.js:513`), and so does `createTeacherSalary` (`src/queries/admin-salary-queries.js:193`).
- Labels: `teachers/salary/page.tsx:746`, `src/lib/salary-report.ts:468`, `src/app/(dashboard)/teachers/page.tsx:4570` (PDF), `:4646` (Excel)

**Fix:** Add `per-student-amount` to the TeacherSalary enum, the record forms, `recalculateAmount` (`teachers/salary/page.tsx:101-115`) and the label helpers (`salaryTypeLabel`, `rateText`). `src/lib/teacher-salary-calculator.ts` already handles it.

### M13: Curriculum reorder moves the wrong lesson while a search filter is active

**Impact:** Reordering lessons during a search moves a different lesson from the one clicked. Nothing is stored until Save is clicked, so the curriculum is corrupted only if the user saves after reordering during a search. While filtering, the "Move Down" disabled check and the "Class N" label are also off.

**Where:** `src/app/(dashboard)/courses/CourseCurriculumModal.tsx`:
- `:1226-1236` build `filteredLessons`; `:1382` maps it with `lesIdx`
- `:1465`, `:1476` call `handleMoveLesson(mod.id, lesIdx, ...)`, which splices the full `m.lessons` at that filtered index (`:507-523`)
- `:1475` (disabled check uses the full count), `:1395` ("Class N" uses the filtered index); save at `:787`

**Fix:** Move by `les.id`, or map to the index in the full list.

### M15: Student export leaves Father, Mother, Age and WhatsApp columns empty

**Impact:** Exported student sheets have those four columns blank, on the website and in the app. No data is lost.

**Where:** The query fetches all fields (`src/queries/student-queries.js:447-452`). The row mapping in `src/app/api/students/export/route.js:37-62` drops them. Both the website (`EXPORT_COLUMNS`, `src/app/(dashboard)/students/page.tsx:203-207`) and the admin app (`fajr-academy-admin/src/screens/students/parts/export.ts:19`) expect them.

**Fix:** Add `fatherName`, `motherName`, `age` (as `s.age ?? ""`) and `whatsappNumber` to the row mapping.

### M26: Affiliation and Visitor Stats count only some student statuses

**Impact:** Totals do not add up. On Affiliation, students in `completed`, `at-risk`, `discontinue`, `discontinued`, `pause` or `paused` fall into neither bucket, so Active + Inactive can be less than the total. On the test data, 20 registrations showed as "16 Active • 1 Inactive". The Visitor Stats student breakdown has the same gap: `discontinue`, `discontinued`, `pause` and `paused` students count in the total but in no row. On the test data the rows added up to 23 of 25 students.

**Where:**
- `src/app/api/admin/affiliation/route.js:122-123`, `:144-145`, `:171-174` count `active` as Active and `inactive` or `suspended` as Inactive. Status enum: `src/model/student-model.js:58`.
- `src/app/api/admin/visitor-stats/route.js:89-100` fills only `active`, `inactive`, `completed`, `at-risk` and `suspended`, but adds every status to `total`. `src/app/(dashboard)/visitor-stats/page.tsx:327-337` shows that total over the five rows.

**Fix:** Add an "Other" bucket (or one per status), or compute inactive as total minus active. Do the same for the Visitor Stats breakdown.

### M28: Large gem deductions are clipped unevenly

**Impact:** Deducting 1,000 gems from a teacher with 30 leaves the total at 0 but shows "This month −970", and the history logs −1,000. A negative monthly balance is allowed by design, but the total dropped by only 30 while the monthly figure dropped by 1,000. The route accepts any number, with no limit or balance check. GET shows the stored monthly figure without applying the month reset, so a large negative "this month" stays visible in later months until the next gem event.

**Where:**
- `src/service/gems-service.js:305-306`: floor `totalGems` at 0 but subtract the full amount from `monthlyGems`
- `src/model/teacher-gems-model.js:60` ("current month (can go negative)"); `awardGems` and `awardGemsMultiple` (`gems-service.js:77`, `:182`) behave the same for penalties
- `src/app/api/admin/teacher-gems/route.js:53-60` (only checks that the amount is a number), `:33` (GET)

**Fix:** Refuse or clamp deductions larger than the balance and record the amount actually applied, or clamp both fields the same way. Apply the month reset when reading. The missing permission check on this route is H9.

### M35: SMS campaigns stay "Sending" when a phone stops polling, and the SMS page polls every 4 seconds while anything waits

**Impact:** Messages become `sending` only after a phone claims them. If that phone then stops polling and no other phone polls, the campaign shows "Sending" with no end. Expired leases (10 minutes, `CLAIM_LEASE_MS`) are failed only when some phone calls claim, or when that phone is removed. Messages queued for a `preferredDevice` that never returns stay queued until it is removed. Separately, the website's SMS page re-fetches the campaign list every 4 seconds whenever the global `queued + sending` count is above 0. Messages queued with no phone polling therefore also keep it polling. No data is lost.

**Where:**
- `src/app/api/sms-gateway/claim/route.ts:29-41` (lease expiry), `:57-69` (claim)
- `src/app/api/admin/sms/devices/[id]/route.ts:121-124` (expiry on phone removal)
- `src/lib/sms/campaign-stats.ts:30-35` (campaign status)
- `src/app/(dashboard)/sms/page.tsx:30`, `:45` (4-second polling)

**Fix:** Also expire stale leases in the stats/campaign reads or in a cron job. Poll slowly, or stop, when no phone is online.

### M38: Lead phone check accepts 3-digit numbers, and website WhatsApp links fail for local numbers

**Impact:** Junk or truncated numbers such as `123` (stored as `+880123`) pass as new leads. A truncated number re-entered in full later creates a second lead for the same person. On the website, WhatsApp links for leads stored as `017…` open `wa.me/017…`, which WhatsApp cannot find. Leads saved through the current phone input (`+880…`) work.

**Where:**
- `MIN_PHONE_DIGITS = 6` (`src/lib/lead-phone.ts:16`) is compared against `leadPhoneKey()`, which includes the country code: `src/lib/leads.ts:276` (`checkLeadNumber`), `:351` (`registerLead`), `:494` (`updateLead`), `:553` (`markLeadsAdmitted`). The client pre-check at `src/app/(dashboard)/lead/page.tsx:669` uses the same rule.
- WhatsApp links: `lead/page.tsx:1200`, `:1275`, `:1463`, `:1502`, `:2570` use `clientNumber.replace(/\D/g, "")`.

**Fix:** Require a realistic number of national digits (BD keys are 13 digits). Build `wa.me` links from `leadPhoneKey(lead.clientNumber)`.

### M40: Support coordinators can only be admin, super-admin, staff or teacher accounts

**Impact:** Office roles such as sales, new-sales or hr-manager can never be picked as ticket coordinators. Deactivated accounts with the allowed roles are still offered, because the filter `status: { $ne: "banned" }` targets a field the User schema does not have (it uses `isActive`). Only the picker is restricted; PATCH accepts any valid user id.

**Where:** `src/app/api/support/route.js:46-49` (role list and status filter), `:140-149` (PATCH accepts any id); `src/model/user-model.js:30-35` (free-form role).

**Fix:** Offer active users (`isActive: true`) whose role grants `support-tickets:update`, and check the same rule in PATCH.

### M41: Teacher ticket ids come from a document count, so tickets created at the same moment fail

**Impact:** The id is `70000 + count + 1`. The unique index prevents duplicates, so when two teachers create tickets at the same moment, one of them gets a 500 with the raw Mongo duplicate-key message. If a ticket were ever removed directly in the database, every later teacher ticket would fail for good. This route is the only code that creates tickets, so the count would never grow again. The app has no ticket delete.

**Where:** `src/app/api/teacher-portal/tickets/route.js:248-250` (`String(70000 + await SupportTicketModel.countDocuments() + 1)`); `src/model/support-ticket-model.js:15-19` (`unique: true`). `createTicket` in the support queries is unused.

**Fix:** Use an atomic counter document (`$inc` with upsert), or retry on E11000.

### M42: Users keep their role's `*` wildcard after it is removed from the role

**Impact:** Granular permissions are read live from the Role document, so role edits do reach users. The copy stored on each user matters only for `*`. Suppose a custom role held `*` when its users were created, and an admin later removes it. Those users keep full access through every place that trusts `user.permissions`. The role editor has no control that adds `*`, so such a role can only come from the API (C1) or the database.

**Where:**
- `src/app/api/users/route.js:42-51` copies the role's permissions into the user when none are sent.
- `src/app/api/roles/route.js:146-149`: PUT syncs only users whose permissions array is empty.
- Live reads: `src/app/api/auth/me/route.js:93-99`, `src/lib/module-access.ts:71`, `src/app/api/auth/login/route.js:78-84`, `src/lib/server-auth.js:162-164`
- `*` trusted from `user.permissions`: `auth/me/route.js:87`, `server-auth.js:158`, `module-access.ts:70`, `src/lib/lead-access.ts:52`, `src/app/api/students/[id]/route.js:74`, `:144`, `src/app/api/attendance/route.js:26`

**Fix:** Stop copying role permissions into users, and keep `user.permissions` for explicit per-user grants only. Or re-sync every user of the role on PUT.

### M43: Creating a user with a role name that has no Role document leaves the user with no permissions

**Impact:** A user created through the API with an unknown role signs in with no permissions, even if explicit permissions were sent. The sidebar, `PermissionContext` and module-gated routes give them nothing. Routes that use `getAuthenticatedUser` fall back to the stored list (Bulk SMS honours it), which is inconsistent. The website cannot do this, because its user form lists only existing roles and sends no permissions. A missing role also defaults to `admin`.

**Where:** `src/app/api/users/route.js:30-53`; `src/model/user-model.js:30` (no enum, default `admin`); `src/app/api/auth/me/route.js:93-99`; `src/lib/module-access.ts:71`; `src/lib/server-auth.js:164`; `src/app/(dashboard)/roles/page.tsx:1259-1270`, `:435`.

**Fix:** Reject an unknown role with 400, and require a role instead of defaulting to `admin`.

### L1: Header notification bell leads to a 404 page

**Impact:** Clicking the bell on any admin page opens "page not found".

**Where:** `src/app/(dashboard)/layout.tsx:522-528` links to `/notifications`; no page exists at that path under `src/app`.

**Fix:** Add a `/notifications` page, backed by the fixed route from H12, or remove the link.

### L2: Website pages hide failed requests

**Impact:** Failures look like success or like empty data:
- The class Reports page shows "No teacher activity" when loading failed.
- Support status and assign changes fail silently.
- A failed course or teacher delete shows no error.
- Some failures appear only as a browser `alert()`.

**Where:**
- `src/app/(dashboard)/classes/reports/page.tsx:117` swallows the load failure.
- `src/app/(dashboard)/support/page.tsx:151`, `:194` swallow status/assign errors.
- `src/app/(dashboard)/courses/page.tsx:695-702` ignores the delete result; `src/app/(dashboard)/teachers/page.tsx:5592` `handleDelete` ignores the DELETE response.
- `src/app/(dashboard)/teachers/add/page.tsx:155` uses `alert()` on upload failure, and the HR employee modal uses `alert()` on a leave delete error.

**Fix:** Check `response.ok` and `success`, show an error state with Retry, and use the app's toast instead of `alert()`.

### Website controls that do not match the server rules (L3, L4, L5, L6, L8, L10)

These are UI problems. Several of these controls work today only because the API behind them is open (C2, C3, C7). They will start failing once the server checks are added, so gate them in the same change.

#### L3: Teachers pages offer edit, salary, payment and create controls without the gates used elsewhere

**Impact:** Read-only users are offered salary, rate, payment-detail and profile edits, and a Save on Add Teacher.

**Where:** `src/app/(dashboard)/teachers/page.tsx`:
- The "% Share" badge (`:5948-5956`) opens `QuickUpdateSalaryModal` for everyone, while the pencil (`:5959`, `:5984`) and "Set %" (`:5999`) are gated.
- ViewTeacherModal "Edit Profile" (`:2606-2609`), "Edit Full Profile" (`:3606-3608`) and "Update Rate / %" (`:3329-3335`) are wired for any reader at `:6153`.
- EditTeacherModal Save (`:1916`) is ungated.
- "Edit Payment Details" (`:4880-4891`) is always passed (`:6168`), unlike the list's gate at `:6108`.
- The row's assign/unassign/notes entries (`:6013`, `:6022`, `:6072`, `:6080`) and Pay Now are ungated.
- `src/app/(dashboard)/teachers/add/page.tsx:1286-1293`: Save Teacher has no create gate (the toolbar Add needs create, `teachers/page.tsx:5686`), and the page is reachable with Read (`src/app/(dashboard)/layout.tsx:98`; `src/app/(dashboard)/admin/page.tsx:945`, `:1235-1236`).
- `can("teacher-management:update")` with one argument (`:5959`, `:5984`, `:5999`) works only because `hasModuleAction` matches the literal string (`src/lib/permissions.ts:126-131`).

**Fix:** Gate each control with `can("teacher-management", "update")` or `can("teacher-management", "create")`, and `teacher-salaries` for pay, using the two-argument form.

#### L4: Students pages show assign, add and delete controls that do not match the server rules

**Impact:**
- Assign, unassign and "Assign First Teacher" are offered to everyone.
- Add Student is reachable with only Read.
- A custom role holding `student-crm:delete` sees a Delete that the server refuses with 403.

**Where:**
- `src/app/(dashboard)/students/page.tsx`: the Teacher History button (`:4160`) has no gate. Inside its modal, Unassign (`:2941-2951`, `:3272-3279`), Assign/Reassign (`:2953-2966`) and "Assign First Teacher" (`:3154-3161`) are ungated. "Update Schedule / Teacher" is gated by update at `:4126`.
- Add Student is gated by create at `:3673`, but `src/app/(dashboard)/admin/page.tsx:902` and `:1232-1233` link to `/students/add` with Read only. The layout guard lets `/students/add` through with Read, and `src/app/(dashboard)/students/add/page.tsx:319` posts with no check.
- Delete is shown with `can("student-crm", "delete")` (`:4174`), but `src/app/api/students/[id]/route.js:136-158` allows only admin, super-admin or `*`.

**Fix:** Gate assign/unassign with `student-crm:update` and the add page with create. Make the server's DELETE check `student-crm:delete` through `getModuleActor`, which also removes C5's forged-role delete, so the button and the server agree.

#### L5: Course students list and curriculum builder ignore `course-management` permissions

**Impact:** Read-only course users see "+ Enroll Student" and can edit and save curricula.

**Where:** `src/app/(dashboard)/courses/page.tsx:817` passes `onEnroll` to `CourseStudentsModal` with no gate ("+ Enroll Student" at `:440-449`), while the card's Enroll is gated by update (`:574`). `src/app/(dashboard)/courses/CourseCurriculumModal.tsx` has no gate; its PUT is at `:793-797`.

**Fix:** Pass `onEnroll`, and allow curriculum saving, only when `can("course-management", "update")`.

#### L6: HR employee modal offers actions the server refuses, and has dead or misleading parts

**Impact:**
- Roles with Create but not Update get an Edit form that always fails.
- Update-only roles get "Record Leave", which always fails.
- Roles without Delete see an attendance Delete that fails.
- Read-only viewers are told to click Edit.
- The "only this person" daily-log filter can never be switched on.
- The leave count reads "(1 days this month)".

**Where:** `src/app/(dashboard)/hr/attendence-list/_components/employee-modal.tsx`:
- `:525` and `:642` show Edit/Mark for `canUpdate || canCreate`, but the PUT needs update (`src/app/api/hr/attendance/employee/[id]/route.ts:84`).
- `:739` shows Record Leave for `canCreate || canUpdate`, but the POST needs create (`src/app/api/hr/attendance/employee/[id]/leave/route.ts:22`).
- `:903-913` show Delete without `canDelete`, but DELETE needs delete (`route.ts:230`).
- `:497` is the subtitle.
- `onShowDaily` is passed (`src/app/(dashboard)/hr/attendence-list/page.tsx:197`) but never destructured (`:61`, `:100`), so the focus filter (`page.tsx:76`, `:85`; `_components/attendance-filters.tsx:90-97`) cannot be reached.
- `:782` is the plural wording.

**Fix:** Gate each button on the exact permission its route needs. Wire up or remove `onShowDaily`. Word the subtitle by the viewer's rights, and fix the plural.

#### L8: SMS page opens "Add phone" for read-only roles and mishandles its form state

**Impact:** Read-only roles get the "Add a phone" pairing form from the Compose tab, and its save always fails with 403. The add form also reopens every time the user returns to the Phones tab, because the request flag is never reset. Blank Limits fields are not saved as 0; they are clamped instead. A blank interval becomes 2 seconds, the fastest rate, which the page itself warns can get a SIM blocked. A blank daily limit becomes 1 SMS per day.

**Where:**
- `src/components/dashboard/bulk-sms/ComposeTab.tsx:417-420`: the link shows when no phone is paired and calls `onAddPhone` with no check.
- `src/app/(dashboard)/sms/page.tsx:189-191` sets `addPhoneRequested` without `can("bulk-sms", "create")`; the Guide path checks it at `:236-239`. The flag is never reset (`:211-215`).
- `src/components/dashboard/bulk-sms/PhonesTab.tsx:67` (`useState(startAdding)`), `:172` (no `canCreate` check), `:327` (`Number("")` is 0)
- `src/app/api/admin/sms/devices/route.ts:44` answers 403. Clamping: `src/lib/sms/devices.ts:91-95`, `src/app/api/admin/sms/devices/[id]/route.ts:60-63`.

**Fix:** Check `bulk-sms:create` on the Compose path, and reset the flag after the form opens. Skip empty Limits fields on the client, sending `undefined` so `clampInt` returns null.

#### L10: Main dashboard links, gates and widgets are inconsistent or dead

**Impact:**
- KPI cards link to pages the viewer may not be allowed to open.
- Roles with granular `module:read` permissions lose Quick Launch shortcuts.
- The System Health shortcut follows the wrong permission.
- The header search box does nothing.
- Pie chart colours can mismatch the list.

**Where:** `src/app/(dashboard)/admin/page.tsx`:
- KPI StatCards (`:858-862`) and the Revenue chart's Finance link (`:1483`) are ungated, while the Quick Launchpad gates the same areas (`:1232-1248`).
- `hasPerm` uses `user.permissions.includes(<bare module id>)` (`:843-848`).
- The System Health shortcut is gated by `system-logs` (`:1268`), but `src/app/(dashboard)/layout.tsx:150` needs `system-health`.
- The "Search module or route..." box (`:1189-1200`) filters `visibleModules` (`:1158-1173`), which is never rendered; `allModules` (`:889-1173`) is dead code.
- Pie colours are indexed by `pieData` but the list by `items`, so they mismatch when a CRM has 0.

**Fix:** Use `hasModuleAction` for every link and gate, and use `system-health` for that shortcut. Remove the dead module directory and search box. Index colours by the same array.

### L11: Emails page shows a hard-coded SMTP status and an empty preview

**Impact:** "SMTP Connected" and "Gmail Gateway: Active" show even when mail is broken, along with a personal mailbox address. The preview never shows the message being typed.

**Where:** `src/app/(dashboard)/emails/page.tsx:375-381` and `:391` are hard-coded status texts. The preview at `:683-687` does not bind the message.

**Fix:** Show the real status from an SMTP check (or remove the badge), and bind the preview to the message state.

### L12: Small teacher-page data and validation slips

**Impact:**
- The profile message says "All 21 required", but there are 22 fields.
- The edit dialog's profile score never counts join date or current service, so it can never reach 100%.
- "Version" on Add Teacher is marked required, but neither the page nor the server checks it.
- Student counts read 0 in the edit modal and "0 Active" in the view modal.

**Where:**
- `src/app/(dashboard)/teachers/page.tsx:2912`; `PROFILE_COMPLETION_FIELDS` in `src/lib/teacher-profile-helper.ts` has 22 fields (9 personal, 4 professional, 7 portfolio, 2 verification).
- `teachers/page.tsx:1335`: the score is built from form state (`:1278-1299`), which has no `joinDate` or `currentService`.
- `src/app/(dashboard)/teachers/add/page.tsx:750` (asterisk); `handleSubmit` (`:224-247`) checks only phone, emergency contact and NID picture.
- `src/queries/teacher-queries.js:164-190`: `getTeacherById` sets neither `studentCount` nor `studentsList`, and `GET /api/teachers/[id]` returns it unchanged. The edit modal reads it at `teachers/page.tsx:1277` (shown at `:1484`, passed at `:1927`); the view modal fetches the same route (`:2479`) and shows "0 Active" (`:2812`).

**Fix:** Correct the count text. Add join date to the form state and the score. Validate Version or drop the asterisk. Set `studentCount` in `getTeacherById`.

### L13: Student View dialog shows the course's database id instead of its name

**Impact:** Staff see a long id where the course title should be.

**Where:** `getStudentById` (`src/queries/student-queries.js:545-626`) does not populate `course`. The page renders it around `src/app/(dashboard)/students/page.tsx:1630`.

**Fix:** Populate the course title in `getStudentById`, or look it up on the page.

### L14: TOT CSV export splits the "Submitted At" column; the question count is hard-coded

**Impact:** The Submitted At value is formatted with `bn-BD` (e.g. `১৩/১১/২০২৬, ১০:৩০:০০ AM`). It contains a comma and is not quoted, so it splits into two cells and pushes IP Address into an extra column. "৬০টি" is hard-coded in two places. It is correct today, because the question bank holds exactly 60 questions, but it will be wrong if the bank changes.

**Where:**
- `src/app/(dashboard)/tot-mangment/page.tsx:250-268`. Submitted At is at `:264`. Name, WhatsApp and duration are already quoted. `submitReason` (`:262`) can only be manual, timeout or expired, so it is safe.
- Hard-coded "৬০টি": `tot-mangment/page.tsx:982` (answer analysis) and `:340` (page subtitle). The questions come from `src/lib/tot-quiz/questions.js` through `/api/dashboard/tot-quiz`.

**Fix:** Quote and escape every CSV field, at least the date. Use `toBanglaDigits(questions.length)` in both places.

### L15: "Resolve & Send Feedback" accepts an empty note

**Impact:** A ticket can be resolved with no note, the same as plain "Mark Resolved". Nothing is sent to the teacher, because the teacher helpdesk hides an empty resolution. One case loses data: if the admin cleared the pre-filled box after an earlier save, the saved note is overwritten with an empty string.

**Where:**
- `src/app/(dashboard)/support/page.tsx:815-818`: the button is disabled only while `actionLoading`.
- `support/page.tsx:233-245`: `handleResolveWithFeedback` sends `resolutionNote: note.trim()` with no empty check, while "Save Feedback Note" (`:809`, `:202`) refuses an empty note. The box is pre-filled at `:118`.
- `src/app/api/support/route.js:151-153` stores the note; `src/app/(teacher)/teacher/teacher-helpdesk/page.tsx:1677` hides it when empty.

**Fix:** Disable the button when `resolutionInput.trim()` is empty, or omit `resolutionNote` from the PATCH when it is empty.

### L16: Wrong status codes and reply shapes on a few routes

**Impact:**
- A duplicate monthly payment returns 500 instead of 409. The form shows the server message, so the user sees the text, but the message always says "A monthly fee payment record…", even for an installment, because monthly fees and installments share one slot.
- A malformed task sort (`sortOrder=2`, or a `sortBy` starting with `$`) returns 500 with a raw Mongoose/Mongo error.
- `teacher-activity` errors use `error` instead of `message`. Its only client ignores both today, so this only breaks the reply convention.
- A wrong Accounts PIN answers 401, the same status as an expired sign-in. So does a wrong password when the super admin changes or turns off the PIN. A client that signs out on 401 ends the session on a typo; the admin app has to special-case it. The website is affected too: its dashboard layout sends every 401 reply to `/login`, so one mistyped PIN on the lock screen, or a wrong password in the PIN settings dialog, throws the user off the Accounts page. The login page then forwards the still-signed-in user to their start page.

**Where:**
- `src/queries/payment-queries.js:254-264` throws a plain Error for the duplicate; `src/app/api/payments/route.js:67-68` maps every error to 500; `src/app/(dashboard)/finance/_components/payment-form-dialog.tsx:173-174` shows `data.message`.
- `src/app/api/tasks/route.js:32-33` pass `sortBy`/`sortOrder` straight into `{ [sortBy]: Number(sortOrder) || -1 }` (`src/queries/task-queries.js:193`).
- `src/app/api/reports/teacher-activity/route.ts:206` returns `{ success: false, error }`; its client is `src/app/(dashboard)/classes/reports/page.tsx:110-117`.
- `src/app/api/admin/accounts/lock/unlock/route.ts:45` (wrong PIN) and `src/app/api/admin/accounts/lock/route.ts:64` (wrong password on PUT and DELETE) answer 401. `src/lib/accounts/server.ts:71` uses 401 for a failed sign-in check. The website's client (`src/components/dashboard/accounts/api.ts:40-58`) treats only 423 specially, but `src/app/(dashboard)/layout.tsx:210-217` wraps `window.fetch` and redirects to `/login` on any 401. The Accounts pages sit under that layout (`src/app/(dashboard)/accounts/`), and the lock screen calls `/lock/unlock` through that wrapped `fetch` (`src/components/dashboard/accounts/AccountsLock.tsx:215`). `src/app/(auth)/login/page.tsx:61-81` sends a signed-in user on to their landing page.

**Fix:** Return 409 for the duplicate, with a message that names the payment type. Whitelist sort fields and map `sortOrder` to 1 or -1. Use the `{ success, message }` envelope in teacher-activity. Answer a wrong PIN or password with 403 (or 422), and keep 401 for a missing or invalid sign-in.

### L17: Lead list sorts empty trial dates first and sends every user account on every call

**Impact:** Sorting by trial date ascending lists leads with no trial first. Each list call also carries every active User as `crmAgents`, which grows with staff numbers.

**Where:** `listLeads` in `src/lib/leads.ts` sorts with nulls first. `src/lib/leads.ts:227` runs `UserModel.find({ isActive: { $ne: false } }).select("fullName email avatar role designation")` on every list call.

**Fix:** Sort nulls last (sort on an "exists" flag first). Serve `crmAgents` from a separate cached endpoint without `avatar`.

### L20: Staff departments `hr`, `cam` and `it` show as "Hr", "Cam" and "It"

**Impact:** Cosmetic: these department labels are title-cased wrongly. The same text is used as the designation fallback.

**Where:** `src/app/api/admin/salary/route.js:133-135` replaces hyphens with spaces and capitalises each word; the result is also the designation fallback at `:145`. Department enum: `src/model/staff-model.js:96-111`. There is no `bd` id; `business-development` already renders correctly.

**Fix:** Use an explicit label map, at least for HR, CAM and IT.

### L21: Affiliate QR codes are drawn by an outside service

**Impact:** When someone opens the QR modal for an affiliate link, the link is sent to `api.qrserver.com` to draw the code. That shares affiliate links with a third party, and the QR fails if the service is down.

**Where:** `src/app/(dashboard)/affiliation/page.tsx:719-722` (img src `api.qrserver.com/v1/create-qr-code/?data=<affiliate url>`). `src/lib/invoice-generator.ts:87-102` has a `getQRCodeBase64` helper that calls the same service, but nothing calls it.

**Fix:** Draw the QR locally with `QRCodeSVG` from `qrcode.react`. It is already a dependency and already used in `src/components/dashboard/bulk-sms/GuideTab.tsx:5`, `:308`. Delete the unused helper.

### L22: The lead "applied again" message runs the name and the status together

**Impact:** When a number that is already a lead is entered again, the message reads, for example, "This number is already a lead (Rahim Uddin New Lead, assigned to nobody yet)…", so the status reads as part of the name. Cosmetic.

**Where:** `src/lib/leads.ts:339` builds `who` as the client name plus a space, and `:344` puts the status straight after it.

**Fix:** Put a separator between the name and the status, such as a comma or " · ".

### L23: Teacher profile completion is lower for viewers without `female-photos`

**Impact:** For a viewer without `female-photos` the server empties a female teacher's photo, and the website then counts "Profile photo" as missing. The same teacher's completion therefore depends on who looks: 59% instead of 64% on the test data, in the teacher list and the view and edit dialogs. The admin app shows the same. Saving the edit dialog does not erase the photo, because an empty photo is not sent.

**Where:**
- `src/lib/photo-access.ts:47` empties the `avatar`. `GET /api/teachers` (`src/app/api/teachers/route.js:30`) and `GET /api/teachers/[id]` (`src/app/api/teachers/[id]/route.js:12`) apply it.
- `src/lib/teacher-profile-helper.ts:25` counts `avatar` as a completion field. The website scores the reply it received: `src/app/(dashboard)/teachers/page.tsx:5901` (list), `:2561` (view dialog), `:1335-1337` (edit dialog). The edit save sends the photo only when it is set (`:1419`).

**Fix:** When the rule empties a photo, also send a flag such as `hasPhoto: true` and let `calcTeacherProfileCompletion` count it. Or compute the completion on the server before the photo is removed.

### L24: Visitor Stats tile and chart read two different counters, and every page load updates every past day

**Impact:**
- The "Today's Visitors" tile and the last day of the 30-day chart come from two collections, so they can disagree. On the test server the tile showed 541 and the chart 581. Every visit increments both, but the chart's counter is read, increased in memory and saved back, so visits at the same moment overwrite each other there and not in the other counter. A failure in one counter is also ignored while the other still counts.
- Each tracked page load also adds 1 to `totalCount` on every older day's document. That write grows with the number of stored days, and nothing reads that field.

**Where:**
- `src/app/api/admin/visitor-stats/route.js:104`: `todayTotal` is `VisitorCountDay.totalCount`. The chart uses `VisitorCount.dailyCount` (`:49-52`; `src/app/(dashboard)/visitor-stats/page.tsx:140-143`; tile at `:206`).
- `src/app/api/track-visit/route.js:21-24` runs both increments with `Promise.allSettled`.
- `src/queries/visitorCount.js:35-47` reads the day, adds 1 and saves; `:50-53` runs the `updateMany` over every other day. `src/queries/visitorCountDay.js:83-92` uses an atomic `$inc`.
- `/api/track-visit` is called on every load of the dashboard, teacher and student layouts (`src/app/(dashboard)/layout.tsx:208`, `src/app/(teacher)/teacher/layout.tsx:129`, `src/app/(student)/student/layout.tsx:164`).

**Fix:** Keep one daily counter, updated with `$inc` and upsert, and read both the tile and the chart from it. Drop the per-visit `updateMany` and the unused `totalCount`.

---

## How this was found

A local copy of the ERP was run on a test server with made-up data: seeded accounts such as `sales1`, `sales2` and `teacher1`, plus invented students, teachers, courses and payments. Automated tests drove the admin app's web build in a browser. API routes were also called directly with curl, both signed in as test accounts and signed out. Each module's code was read, and every item above was checked against the code again. Items marked as found by code reading were not exercised. Nothing was run against the production server or the live database.
