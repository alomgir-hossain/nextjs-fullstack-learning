# Module 8: Authentication and Authorization

**Save this file as:** `notes/module-08.md`
**Your practice code goes in:** `practice/src/app/module-08/` and `practice/src/app/api/module-08/`
**Shared code goes in:** `practice/src/lib/auth/`, `practice/src/lib/schemas/` and `practice/src/components/module-08/`
**Also new:** `practice/src/proxy.ts`

**Before you start:** finish Module 7. You need Prisma 7 with Neon, Server Actions, Zod, Route Handlers and `searchParams`.

**What you will learn:** the difference between authentication and authorization, password hashing, sessions with an httpOnly cookie and a signed token (JWT), signup, login and logout, a **data access layer**, `proxy.ts`, roles (USER and ADMIN), ownership checks, protected API routes, rate limiting, safe redirects, and the library way with Better Auth.

**What you will build:** an app where you can sign up, log in, keep private notes, and an admin page that manages users. Then a Team Tasks mini project.

**A note about libraries (checked while writing this module):**

- Auth.js (the new name for NextAuth) has been in **maintenance mode** since September 2025. It only gets security fixes, and its own team recommends **Better Auth** for new projects.
- Next.js 16 renamed `middleware.ts` to **`proxy.ts`**.
- So we do two things: Part A builds auth **by hand** (you learn exactly how it works, and it matches Express JWT knowledge you have). Part B shows **Better Auth**, the library you would normally use in a real project.

## Contents

1. Authentication vs authorization
2. How sessions work
3. Password hashing
4. The three layers of protection
5. Roles and ownership
6. Which approach to choose
7. In Express, you would...
8. Build: setup
9. Build: the auth helpers
10. Build: schemas
11. Build: Server Actions
12. Build: the form and the pages
13. Build: dashboard and admin
14. Build: `proxy.ts`
15. Build: protected API routes
16. Try it
17. Line-by-line explanation
18. Part B: the library way (Better Auth)
19. Other ways
20. Security checklist
21. Challenges and mini project
22. Common errors
23. Self-check questions and answers
24. Progress tracker
25. Checklist and Git

---

## 1. Authentication vs authorization

- **Authentication (authn):** who are you? Signup, login, logout.
- **Authorization (authz):** what are you allowed to do? Roles ("only admins") and ownership ("only the owner of a note can delete it").

Two questions, two separate checks. Many real bugs come from doing the first and forgetting the second.

---

## 2. How sessions work

1. The user logs in with email and password.
2. The server checks the password. If correct, it creates a **session token** (a signed JWT that says "this is user 5, valid for 7 days").
3. The token is sent back in a **cookie** with these settings:
   - `httpOnly`: JavaScript in the browser cannot read it, so a script injected into your page (XSS) cannot steal it.
   - `secure` (in production): only sent over HTTPS.
   - `sameSite: "lax"`: not sent on cross-site POST requests, which blocks most CSRF attacks.
4. The browser sends the cookie on every request. The server verifies the signature and knows who the user is.

**Why a cookie and not `localStorage`?** Anything in `localStorage` can be read by any script on your page. An httpOnly cookie cannot.

**What goes in the token?** Only the user's ID. We **do not** put the role in the token. We read the user (and role) from the database on each request, so if you change someone's role or delete them, it takes effect immediately.

**The trade-off of JWT sessions:** a stateless token cannot be "cancelled" before it expires. We keep the expiry at 7 days and always re-check the user in the database. Database sessions (see "Other ways") can be cancelled at once.

---

## 3. Password hashing

Never store passwords. Store a **hash**: a one-way scramble.

- Use a slow, salted algorithm made for passwords: **bcrypt** (we use the `bcryptjs` package) or argon2. Never use plain SHA-256 or MD5 for passwords, because they are too fast to guess.
- The **cost** (we use 12) controls how slow it is. Slow for attackers, fast enough for one login.
- bcrypt only reads the first **72 bytes** of a password, so we set a maximum length of 72.
- Wrong email and wrong password give the **same message** ("Invalid email or password"), so attackers cannot find out which emails are registered.
- When the email does not exist, we still run a hash comparison against a dummy hash, so the response time does not reveal that.

---

## 4. The three layers of protection

Next.js 16 and security experts agree on this order:

1. **`proxy.ts` (optimistic, early):** a fast check on the cookie. "No valid session? Redirect to login." It improves the user experience. It is **not** your security boundary, because it only sees URLs, and it can be bypassed or misconfigured (a matcher that misses a path).
2. **Data access layer (DAL, the real check):** one server-only module with functions like `requireUser()` and `requireAdmin()`. Every page and handler that touches protected data calls it.
3. **Every Server Action and API route re-checks:** a Server Action can be called directly with a POST request, so **it must verify the user itself**, even if the page that shows the button is already protected.

Rule: **check as close to the data as possible.**

---

## 5. Roles and ownership

- **Role check (RBAC):** `if (user.role !== "ADMIN")`. Put the check in `requireAdmin()`.
- **Ownership check:** a user may only touch rows where `userId` is theirs. Best done **inside the database query**, so a forgotten `if` cannot leak data:

```ts
prisma.note.deleteMany({ where: { id, userId: user.id } }); // deletes nothing if it is not yours
```

- Use `403 Forbidden` when logged in but not allowed, and `401 Unauthorized` when not logged in. For "someone else's note", `404` is also common, because it does not confirm that the note exists.

---

## 6. Which approach to choose

| Approach | Good for | Watch out |
|---|---|---|
| **Own code (Part A)** | learning, small apps with only email and password | you own every security detail |
| **Better Auth (Part B)** | most new projects: email and password, social login, verification, roles, plugins | needs its own tables |
| **Auth.js / NextAuth** | existing projects that already use it | maintenance mode, the v5 line is still labeled beta |
| **Clerk or similar (hosted)** | fastest launch, you do not store users | cost, depends on a vendor |

Whatever you pick, the **three layers** in section 4 stay the same.

---

## 7. In Express, you would...

```js
app.use(cookieParser());

const requireAuth = (req, res, next) => {
  const token = req.cookies.session;                   // or the Authorization header
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: "Unauthorized" });
  }
};
const requireRole = (role) => (req, res, next) =>
  req.user.role === role ? next() : res.status(403).json({ message: "Forbidden" });

app.post("/login", async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash)))
    return res.status(401).json({ message: "Invalid credentials" });
  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: "7d" });
  res.cookie("session", token, { httpOnly: true, sameSite: "lax" }).json({ ok: true });
});

app.get("/admin/users", requireAuth, requireRole("ADMIN"), listUsers);
```

- **Middleware chain:** Express puts `requireAuth` and `requireRole` in front of each route. Next.js has no per-route chain. You call `requireUser()` and `requireAdmin()` at the top of each page, action or handler. Same idea, different place.
- **Global guard:** Express uses `app.use(requireAuth)`. In Next.js, `proxy.ts` is the global guard, but only for fast redirects.
- **Same libraries:** `bcrypt` and a JWT library work the same way. We use `jose` here because it works in all Next.js runtimes.
- **Cookies vs headers:** in Express you may send `Authorization: Bearer ...` to a mobile app. Our browser app uses an httpOnly cookie. (Module 10's capstone can add bearer tokens for mobile clients.)
- **Server Actions:** Express has no equivalent. They are public endpoints, so each must check the user.
- **Why they differ:** Next.js pages, actions and APIs run in many places, so the check lives in shared functions you call, not in one pipeline.
- **When each is better:** an Express API serving a separate mobile app and web app often prefers bearer tokens. A Next.js full-stack app prefers cookies.

---

## 8. Build: setup

From `practice/`:

```bash
npm install jose bcryptjs server-only
```

Generate a secret (a long random string) and put it in `.env.local`:

```bash
openssl rand -base64 32
```

```
SESSION_SECRET=paste-the-random-string-here
```

Add the **name** to `.env.example`:

```
SESSION_SECRET=generate-with-openssl-rand-base64-32
```

Never share or commit the secret. Anyone with it can create tokens for any user. Changing it logs everyone out.

Add these models to the **end** of `prisma/schema.prisma`:

```prisma
enum Role {
  USER
  ADMIN
}

model User {
  id           Int      @id @default(autoincrement())
  name         String
  email        String   @unique
  passwordHash String
  role         Role     @default(USER)
  notes        Note[]
  createdAt    DateTime @default(now())
}

model Note {
  id        Int      @id @default(autoincrement())
  title     String
  userId    Int
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())

  @@index([userId])
}
```

Then:

```bash
npx prisma migrate dev --name add_users_notes
npx prisma generate
```

Restart `npm run dev`.

Files:

```
src/
├── proxy.ts
├── lib/
│   ├── rate-limit.ts
│   ├── auth/
│   │   ├── token.ts
│   │   ├── session.ts
│   │   ├── password.ts
│   │   └── dal.ts
│   └── schemas/auth.ts
├── components/module-08/AuthForm.tsx
└── app/
    ├── module-08/
    │   ├── page.tsx
    │   ├── actions.ts
    │   ├── login/page.tsx
    │   ├── signup/page.tsx
    │   ├── dashboard/{page.tsx, actions.ts}
    │   └── admin/{page.tsx, actions.ts}
    └── api/module-08/
        ├── me/route.ts
        └── admin/users/route.ts
```

---

## 9. Build: the auth helpers

`src/lib/auth/token.ts` (pure functions, no `next/headers`, so `proxy.ts` can use it)

```ts
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "session";
export const SESSION_DAYS = 7;

function getKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("Please set SESSION_SECRET in .env.local");
  return new TextEncoder().encode(secret);
}

export async function signToken(userId: number): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(getKey());
}

export async function verifyToken(token: string): Promise<number | null> {
  try {
    const { payload } = await jwtVerify(token, getKey(), {
      algorithms: ["HS256"],
    });
    const id = Number(payload.sub);
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}
```

`src/lib/auth/session.ts`

```ts
import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_DAYS, signToken, verifyToken } from "./token";

export async function createSession(userId: number) {
  const token = await signToken(userId);
  const store = await cookies();

  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * SESSION_DAYS,
  });
}

export async function deleteSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function readSessionUserId(): Promise<number | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  return token ? verifyToken(token) : null;
}
```

`src/lib/auth/password.ts`

```ts
import "server-only";
import bcrypt from "bcryptjs";

const COST = 12;

let dummyHash: string | undefined;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, COST);
}

export async function verifyPassword(
  password: string,
  hash: string | undefined
): Promise<boolean> {
  if (!hash) {
    dummyHash ??= await bcrypt.hash("not-a-real-password", COST);
    await bcrypt.compare(password, dummyHash);
    return false;
  }
  return bcrypt.compare(password, hash);
}
```

`src/lib/auth/dal.ts` (the data access layer)

```ts
import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { readSessionUserId } from "./session";

export const getCurrentUser = cache(async () => {
  const userId = await readSessionUserId();
  if (!userId) return null;

  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, role: true },
  });
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/module-08/login");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/module-08/dashboard");
  return user;
}
```

`src/lib/rate-limit.ts`

```ts
type Entry = { count: number; resetAt: number };

const globalForLimit = globalThis as unknown as { rateLimitStore?: Map<string, Entry> };
const store = globalForLimit.rateLimitStore ?? (globalForLimit.rateLimitStore = new Map());

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || entry.resetAt < now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSec: 0 };
  }

  entry.count += 1;
  return {
    ok: entry.count <= limit,
    retryAfterSec: Math.ceil((entry.resetAt - now) / 1000),
  };
}
```

This store lives in one server's memory. It is enough for learning, but on serverless hosting each instance has its own memory. A real app uses a shared store (for example Upstash Redis).

---

## 10. Build: schemas

`src/lib/schemas/auth.ts`

```ts
import { z } from "zod";

export const passwordSchema = z
  .string()
  .min(8, { error: "Password must be at least 8 characters" })
  .max(72, { error: "Password must be 72 characters or less" });

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Enter a valid email" }));

export const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: "Name must be at least 2 characters" })
    .max(80, { error: "Name must be 80 characters or less" }),
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: "Enter your password" }),
});

export const noteSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, { error: "Write something" })
    .max(200, { error: "Keep it under 200 characters" }),
});

export const roleSchema = z.object({
  userId: z.coerce.number().int().positive(),
  role: z.enum(["USER", "ADMIN"]),
});
```

At login we only check that a password was typed. The strength rules are for signup.

---

## 11. Build: Server Actions

`src/app/module-08/actions.ts`

```ts
"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, deleteSession } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { rateLimit } from "@/lib/rate-limit";
import { isKnownError } from "@/lib/queries/library-sql";
import { loginSchema, signupSchema } from "@/lib/schemas/auth";

export type AuthState = {
  errors?: Record<string, string[] | undefined>;
  message?: string;
};

function safeRedirect(from: string) {
  return from.startsWith("/module-08/") ? from : "/module-08/dashboard";
}

export async function signupAction(
  _prev: AuthState,
  formData: FormData
): Promise<AuthState> {
  const parsed = signupSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors };
  }

  const { name, email, password } = parsed.data;
  const passwordHash = await hashPassword(password);

  let userId: number;
  try {
    const user = await prisma.user.create({
      data: { name, email, passwordHash },
      select: { id: true },
    });
    userId = user.id;
  } catch (error) {
    if (isKnownError(error, "P2002")) {
      return { errors: { email: ["An account with this email already exists"] } };
    }
    throw error;
  }

  await createSession(userId);
  redirect("/module-08/dashboard");
}

export async function loginAction(
  _prev: AuthState,
  formData: FormData
): Promise<AuthState> {
  const parsed = loginSchema.safeParse({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors };
  }

  const { email, password } = parsed.data;

  const limit = rateLimit(`login:${email}`, 5, 15 * 60 * 1000);
  if (!limit.ok) {
    const minutes = Math.ceil(limit.retryAfterSec / 60);
    return { message: `Too many attempts. Try again in ${minutes} minute(s).` };
  }

  const user = await prisma.user.findUnique({ where: { email } });
  const valid = await verifyPassword(password, user?.passwordHash);

  if (!user || !valid) {
    return { message: "Invalid email or password" };
  }

  await createSession(user.id);
  redirect(safeRedirect(String(formData.get("from") ?? "")));
}

export async function logoutAction() {
  await deleteSession();
  redirect("/module-08/login");
}
```

`redirect()` works by throwing a special error, so it must stay **outside** any `try/catch` (as above).

---

## 12. Build: the form and the pages

`src/components/module-08/AuthForm.tsx`

```tsx
"use client";

import { useActionState } from "react";
import { loginAction, signupAction, type AuthState } from "@/app/module-08/actions";

const initialState: AuthState = {};

function Field(props: {
  name: string;
  label: string;
  type?: string;
  autoComplete?: string;
  error?: string;
}) {
  return (
    <div>
      <label htmlFor={props.name} className="block text-sm font-medium">
        {props.label}
      </label>
      <input
        id={props.name}
        name={props.name}
        type={props.type ?? "text"}
        autoComplete={props.autoComplete}
        className="w-full rounded border p-2"
      />
      {props.error && <p className="text-sm text-red-600">{props.error}</p>}
    </div>
  );
}

export default function AuthForm({
  mode,
  from,
}: {
  mode: "login" | "signup";
  from?: string;
}) {
  const isSignup = mode === "signup";
  const [state, formAction, isPending] = useActionState(
    isSignup ? signupAction : loginAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-3">
      {from && <input type="hidden" name="from" value={from} />}

      {isSignup && (
        <Field name="name" label="Name" autoComplete="name" error={state.errors?.name?.[0]} />
      )}
      <Field name="email" label="Email" type="email" autoComplete="email" error={state.errors?.email?.[0]} />
      <Field
        name="password"
        label="Password"
        type="password"
        autoComplete={isSignup ? "new-password" : "current-password"}
        error={state.errors?.password?.[0]}
      />

      {state.message && <p className="text-red-600">{state.message}</p>}

      <button
        disabled={isPending}
        className="w-full rounded bg-black px-4 py-2 text-white disabled:opacity-50"
      >
        {isPending ? "Please wait..." : isSignup ? "Create account" : "Log in"}
      </button>
    </form>
  );
}
```

`src/app/module-08/login/page.tsx`

```tsx
import Link from "next/link";
import AuthForm from "@/components/module-08/AuthForm";

type Props = { searchParams: Promise<{ from?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { from } = await searchParams;

  return (
    <main className="mx-auto max-w-sm space-y-4 p-6">
      <h1 className="text-2xl font-bold">Log in</h1>
      <AuthForm mode="login" from={from} />
      <p className="text-sm">
        No account?{" "}
        <Link href="/module-08/signup" className="text-blue-600 underline">
          Sign up
        </Link>
      </p>
    </main>
  );
}
```

`src/app/module-08/signup/page.tsx`

```tsx
import Link from "next/link";
import AuthForm from "@/components/module-08/AuthForm";

export default function SignupPage() {
  return (
    <main className="mx-auto max-w-sm space-y-4 p-6">
      <h1 className="text-2xl font-bold">Create account</h1>
      <AuthForm mode="signup" />
      <p className="text-sm">
        Already registered?{" "}
        <Link href="/module-08/login" className="text-blue-600 underline">
          Log in
        </Link>
      </p>
    </main>
  );
}
```

`src/app/module-08/page.tsx`

```tsx
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/dal";

export default async function Module08Home() {
  const user = await getCurrentUser();

  return (
    <main className="mx-auto max-w-2xl space-y-3 p-6">
      <h1 className="text-3xl font-bold">Module 8: Auth</h1>
      {user ? (
        <p>
          Signed in as {user.name} ({user.role}).{" "}
          <Link href="/module-08/dashboard" className="text-blue-600 underline">
            Dashboard
          </Link>
        </p>
      ) : (
        <p>
          <Link href="/module-08/login" className="text-blue-600 underline">
            Log in
          </Link>{" "}
          or{" "}
          <Link href="/module-08/signup" className="text-blue-600 underline">
            sign up
          </Link>
        </p>
      )}
    </main>
  );
}
```

---

## 13. Build: dashboard and admin

`src/app/module-08/dashboard/actions.ts`

```ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth/dal";
import { noteSchema } from "@/lib/schemas/auth";

export async function addNoteAction(formData: FormData) {
  const user = await requireUser();

  const parsed = noteSchema.safeParse({
    title: String(formData.get("title") ?? ""),
  });
  if (!parsed.success) return;

  await prisma.note.create({
    data: { title: parsed.data.title, userId: user.id },
  });
  revalidatePath("/module-08/dashboard");
}

export async function deleteNoteAction(formData: FormData) {
  const user = await requireUser();

  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;

  await prisma.note.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/module-08/dashboard");
}
```

`src/app/module-08/dashboard/page.tsx`

```tsx
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth/dal";
import { logoutAction } from "../actions";
import { addNoteAction, deleteNoteAction } from "./actions";

export default async function DashboardPage() {
  const user = await requireUser();

  const notes = await prisma.note.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Hello, {user.name}</h1>
          <p className="text-sm text-gray-500">
            {user.email} ({user.role})
          </p>
        </div>
        <form action={logoutAction}>
          <button className="rounded border px-3 py-1">Log out</button>
        </form>
      </header>

      {user.role === "ADMIN" && (
        <Link href="/module-08/admin" className="text-blue-600 underline">
          Admin page
        </Link>
      )}

      <form action={addNoteAction} className="flex gap-2">
        <input name="title" placeholder="New note" className="flex-1 rounded border p-2" />
        <button className="rounded bg-black px-4 py-2 text-white">Add</button>
      </form>

      <ul className="space-y-2">
        {notes.map((note) => (
          <li key={note.id} className="flex items-center justify-between rounded border p-2">
            <span>{note.title}</span>
            <form action={deleteNoteAction}>
              <input type="hidden" name="id" value={note.id} />
              <button className="text-red-600">Delete</button>
            </form>
          </li>
        ))}
        {notes.length === 0 && <li className="text-gray-500">No notes yet.</li>}
      </ul>
    </main>
  );
}
```

`src/app/module-08/admin/actions.ts`

```ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/dal";
import { roleSchema } from "@/lib/schemas/auth";

export async function setRoleAction(formData: FormData) {
  const admin = await requireAdmin();

  const parsed = roleSchema.safeParse({
    userId: String(formData.get("userId") ?? ""),
    role: String(formData.get("role") ?? ""),
  });
  if (!parsed.success) return;

  if (parsed.data.userId === admin.id) return;

  await prisma.user.update({
    where: { id: parsed.data.userId },
    data: { role: parsed.data.role },
  });
  revalidatePath("/module-08/admin");
}
```

`src/app/module-08/admin/page.tsx`

```tsx
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/dal";
import { setRoleAction } from "./actions";

export default async function AdminPage() {
  const admin = await requireAdmin();

  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      _count: { select: { notes: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-6">
      <h1 className="text-2xl font-bold">Admin: users</h1>
      <Link href="/module-08/dashboard" className="text-blue-600 underline">
        Back to dashboard
      </Link>

      <ul className="space-y-2">
        {users.map((u) => (
          <li key={u.id} className="flex items-center justify-between rounded border p-3">
            <div>
              <p className="font-semibold">
                {u.name} <span className="text-sm text-gray-500">({u.role})</span>
              </p>
              <p className="text-sm text-gray-600">
                {u.email}, {u._count.notes} note(s)
              </p>
            </div>

            {u.id !== admin.id && (
              <form action={setRoleAction}>
                <input type="hidden" name="userId" value={u.id} />
                <input
                  type="hidden"
                  name="role"
                  value={u.role === "ADMIN" ? "USER" : "ADMIN"}
                />
                <button className="text-blue-600">
                  {u.role === "ADMIN" ? "Make user" : "Make admin"}
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
```

Notice that we **never select `passwordHash`** in these queries. Select only the fields you need.

---

## 14. Build: `proxy.ts`

`src/proxy.ts` (next to the `app` folder, **not** inside it)

```ts
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifyToken } from "@/lib/auth/token";

export async function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const userId = token ? await verifyToken(token) : null;

  const { pathname } = request.nextUrl;
  const isAuthPage =
    pathname === "/module-08/login" || pathname === "/module-08/signup";

  if (!userId && !isAuthPage) {
    const url = new URL("/module-08/login", request.url);
    url.searchParams.set("from", pathname);
    return NextResponse.redirect(url);
  }

  if (userId && isAuthPage) {
    return NextResponse.redirect(new URL("/module-08/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/module-08/dashboard/:path*",
    "/module-08/admin/:path*",
    "/module-08/login",
    "/module-08/signup",
  ],
};
```

Remember: this only improves the experience. Even if you delete this file, the pages still protect themselves through `requireUser()`. Try it. That proves the real check is in the DAL.

---

## 15. Build: protected API routes

`src/app/api/module-08/me/route.ts`

```ts
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "Not logged in" }, { status: 401 });
  }
  return NextResponse.json(user);
}
```

`src/app/api/module-08/admin/users/route.ts`

```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/dal";

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ message: "Not logged in" }, { status: 401 });
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json({ message: "Admins only" }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true },
  });
  return NextResponse.json(users);
}
```

API routes use `getCurrentUser()` and answer with a **status code**. They should not use `requireUser()`, because that redirects to a login page, which makes no sense for a JSON client.

---

## 16. Try it

1. Open `/module-08/signup` and create an account. You land on the dashboard.
2. Add and delete notes. Log out. Try to open `/module-08/dashboard` and see the redirect to the login page, with `?from=` in the URL. After login, you return to the dashboard.
3. Try a wrong password. You see the generic message. Try 6 wrong passwords in a row to see the rate limit.
4. Open DevTools, **Application**, **Cookies**. Find `session`. It is `HttpOnly`. In the Console, type `document.cookie` and notice that `session` is not there.
5. Open `/module-08/admin` as a normal user. You are redirected.
6. Make yourself admin: run `npx prisma studio`, open the `User` table, and change your `role` to `ADMIN`. Reload. Now `/module-08/admin` works. Add a second account (use a private window) and promote or demote it.
7. Open `/api/module-08/me` (200 when logged in). Open `/api/module-08/admin/users` as a normal user (403).
8. Test logged out with curl:

```bash
curl -i http://localhost:3000/api/module-08/me
curl -i http://localhost:3000/api/module-08/admin/users
```

Both should return `401`.

9. Check the `passwordHash` of your user in Prisma Studio. It starts with `$2`, which marks a bcrypt hash.

---

## 17. Line-by-line explanation

### `token.ts`

- `new TextEncoder().encode(secret)`: turns the secret text into bytes, which `jose` needs.
- `new SignJWT({})`: a token with no custom data. The user ID goes in the standard `sub` (subject) field.
- `.setProtectedHeader({ alg: "HS256" })`: sign with HMAC SHA-256, a shared-secret method.
- `.setIssuedAt()` and `.setExpirationTime("7d")`: when it was made and when it stops working.
- `jwtVerify(token, key, { algorithms: ["HS256"] })`: checks the signature and the expiry. Allowing only the algorithm we use prevents algorithm-confusion tricks.
- `catch { return null }`: any bad, changed or expired token becomes "no user".

### `session.ts`

- `import "server-only"`: the build fails if this file is ever imported into client code.
- `cookies()` is async in Next.js 16.
- `maxAge` is in seconds.
- `cookies().set` only works in Server Actions and Route Handlers (not while rendering a page). That is why only actions call `createSession`.

### `password.ts`

- `bcrypt.hash(password, 12)`: makes a salted hash. The salt is stored inside the hash string.
- `dummyHash ??= await ...`: create the dummy hash only the first time.
- If there is no real hash (unknown email), we still do a comparison so the timing looks the same.

### `dal.ts`

- `cache(...)` from React: within **one request**, several calls to `getCurrentUser()` run the query only once.
- `select`: never loads `passwordHash`.
- `requireUser` redirects when nobody is logged in. `requireAdmin` first requires a user, then checks the role.

### `actions.ts`

- `_prev`: required first parameter of `useActionState` actions.
- `parsed.data` is already trimmed and lowercased by the schema, so `Ali@Mail.com` and `ali@mail.com` are the same account.
- The signup error message for a duplicate email does tell a visitor that the email is registered. That is a common trade-off, because users need to know. Login does not reveal it.
- `safeRedirect`: only allows paths that start with `/module-08/`. Without it, `?from=https://evil.com` would be an **open redirect**.
- `rateLimit(\`login:${email}\`, 5, 15 * 60 * 1000)`: at most 5 attempts per email in 15 minutes.

### `AuthForm.tsx`

- One component for both forms. `mode` chooses which action and which fields.
- `autoComplete`: helps password managers. `new-password` for signup, `current-password` for login.
- The hidden `from` input carries the page the user wanted before the login.

### `dashboard/actions.ts`

- Every action starts with `await requireUser()`. A direct POST to the action without a session redirects and does nothing.
- `deleteMany({ where: { id, userId: user.id } })`: the ownership check is inside the query. A user cannot delete another user's note, even by changing the hidden `id`.

### `admin/actions.ts`

- `requireAdmin()` again in the action. Hiding the button for normal users is not security.
- `userId === admin.id`: an admin cannot change their own role, so you cannot lock yourself out.

### `proxy.ts`

- It runs before matching pages. `matcher` limits which URLs it runs on.
- It only checks that a valid token exists. It never reads the database.
- `NextResponse.redirect(...)`: sends the browser to another URL.
- Signed-in users are sent away from the login and signup pages.

### API routes

- `401` (not logged in) vs `403` (logged in but not allowed).
- They answer in JSON, not with redirects.

---

## 18. Part B: the library way (Better Auth)

**Do this part later**, in your first capstone project (Module 10), where you start with a fresh database. Better Auth creates its own tables (`user`, `session`, `account`, `verification`), and they would clash with the `User` model we just built. For now, read it and compare each piece with Part A.

### What it gives you

Email and password, sessions stored in the database (they can be cancelled), social login (GitHub, Google), email verification, password reset, roles and more through plugins.

### The pieces

Install:

```bash
npm install better-auth
```

Environment:

```
BETTER_AUTH_SECRET=generate-with-openssl-rand-base64-32
BETTER_AUTH_URL=http://localhost:3000
```

`src/lib/auth.ts`

```ts
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/prisma";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: { enabled: true },
  socialProviders: {
    github: {
      clientId: process.env.GITHUB_CLIENT_ID as string,
      clientSecret: process.env.GITHUB_CLIENT_SECRET as string,
    },
  },
  plugins: [nextCookies()],
});
```

`src/app/api/auth/[...all]/route.ts`

```ts
import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

export const { GET, POST } = toNextJsHandler(auth);
```

`src/lib/auth-client.ts`

```ts
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();
```

Create the tables: generate the models with the Better Auth CLI, then migrate with Prisma:

```bash
npx auth@latest generate
npx prisma migrate dev --name add_better_auth
npx prisma generate
```

(If that command name is not found, open the Better Auth installation docs. CLI names change. Better Auth 1.7 supports Prisma 7.)

### Using it

Sign up, log in and log out from a client component:

```ts
await authClient.signUp.email({ name, email, password });
await authClient.signIn.email({ email, password });
await authClient.signIn.social({ provider: "github", callbackURL: "/dashboard" });
await authClient.signOut();
```

Read the session on the **server**:

```ts
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

const session = await auth.api.getSession({ headers: await headers() });
if (!session) redirect("/login");
```

That `getSession` call is the same idea as our `requireUser()`. Put it in a DAL function so every page uses one place.

`proxy.ts` works the same as ours: only an early redirect, with the real check in the page or action.

### GitHub login (OAuth) in short

1. On GitHub: **Settings, Developer settings, OAuth Apps, New OAuth App**.
2. Homepage URL: `http://localhost:3000`. Callback URL: `http://localhost:3000/api/auth/callback/github`.
3. Put the Client ID and a generated Client Secret in `.env.local` as `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`.
4. For production, make a second OAuth App with your real domain.

### Hand-written vs Better Auth

| | Part A (own code) | Better Auth |
|---|---|---|
| Session | stateless JWT in a cookie | stored in the database, can be revoked |
| Password reset, email verification | you build them (Module 9 does reset) | built in |
| Social login | you build it | a few lines |
| You maintain | all security code | configuration |
| Learn | exactly how it works | how to use a tool |

---

## 19. Other ways

**Database sessions instead of JWT:** store a random session ID in the cookie, and a `Session` row (userId, expiresAt) in the database. Logging out or banning a user deletes the row, and the session dies at once. It costs one database lookup per request. Better Auth works this way.

**A `tokenVersion` column on `User`:** put the version in the JWT and compare it to the database. Increase it on "log out everywhere" or password change, and old tokens stop working. This keeps JWTs but adds revocation.

**Argon2 instead of bcrypt:** newer and the recommended algorithm in many guides (use `@node-rs/argon2`). bcrypt is still safe and simpler to install, so we used it.

**Bearer tokens for a mobile app:** the app sends `Authorization: Bearer <token>`. Your Route Handlers read the header instead of the cookie. Use a short-lived access token and a refresh token.

**Hosted auth (Clerk and others):** no password code at all, but you depend on a vendor and a price.

**Check the user in `proxy.ts` with the database:** possible, but it slows every request. Keep `proxy.ts` light.

---

## 20. Security checklist

- Passwords are hashed with bcrypt or argon2, never stored or logged.
- The session cookie is `httpOnly`, `secure` in production, and `sameSite: "lax"`.
- Secrets are only in env files that are **not** committed.
- Wrong email and wrong password give the same message.
- Login is rate limited. (Use a shared store in production.)
- Every page, Server Action and API route that needs a user checks it. `proxy.ts` is only an early redirect.
- Ownership is checked **inside the database query**.
- The role comes from the database, not from the token.
- `passwordHash` is never selected, never returned, never sent to the browser.
- Redirect targets after login are checked (no open redirects).
- Use HTTPS in production.
- Verify emails and offer password reset (Module 9 builds reset).

---

## 21. Challenges and mini project

1. Show a "Welcome back" message on the login page after signup (use a cookie or a query parameter).
2. Add a "Change password" form that asks for the current password.
3. Add a `tokenVersion` to `User`, put it in the JWT, and add a "Log out everywhere" button.
4. Show the user's name in a shared header component for all Module 8 pages.
5. Add an `/api/module-08/notes` route that lists only the logged-in user's notes.
6. Delete `src/proxy.ts` temporarily and prove that the pages still redirect.

### Mini project: Team Tasks

- Models: `Team` (name), `Membership` (user, team, role `OWNER | MEMBER`), `Task` (title, done, team, creator).
- Anyone logged in can create a team and becomes its `OWNER`.
- Only members can see a team's tasks. Only the `OWNER` can invite members (by email, for users that already exist) and delete the team.
- A member can mark tasks done. Only the task's creator or the owner can delete a task.
- Every check lives in DAL functions (`requireMember(teamId)`, `requireOwner(teamId)`) and is used in the pages, Server Actions **and** API routes.
- An API `GET /api/module-08/teams` returns only the logged-in user's teams (401 if not logged in).
- Test with two accounts in two browsers. Try to open a team's page with the other user and make sure you get a 404 or a redirect.

Commit message: `module 8: mini project - team tasks`

---

## 22. Common errors

- **"Please set SESSION_SECRET":** the variable is missing in `.env.local`, or you did not restart the dev server.
- **Cookies cannot be modified:** you called `cookies().set` or `delete` while rendering a page. Do it only in a Server Action or Route Handler.
- **`redirect` seems to do nothing or throws `NEXT_REDIRECT`:** you put `redirect()` inside `try/catch`. Move it outside.
- **Redirect loop:** the login page is in the matcher but the proxy sends it to itself. Check the `isAuthPage` logic.
- **`proxy.ts` is ignored:** it must be in `src/` (next to `app`) or at the project root, and export a function named `proxy`.
- **`server-only` build error:** you imported a server file (like `dal.ts`) into a `"use client"` file.
- **Prisma "Property user does not exist":** you did not run `npx prisma generate` after the migration.
- **Always "Invalid email or password":** the email is stored lowercase, but the form was not normalized, or you created the user directly in Studio with a fake hash. Sign up through the form.
- **You cannot reach `/module-08/admin` after changing the role:** the role is read from the database each time, so reload the page. Check the exact value `ADMIN`.
- **Logged out too early:** the cookie `maxAge` or the token expiry is too short, or the secret changed.

---

## 23. Self-check questions and answers

1. What is the difference between authentication and authorization? **Authentication checks who you are. Authorization checks what you may do.**
2. Why store the session in an httpOnly cookie and not in `localStorage`? **Scripts on the page can read `localStorage`, but they cannot read an httpOnly cookie, so XSS cannot steal it.**
3. Why do we hash passwords with bcrypt and not SHA-256? **bcrypt is slow and salted on purpose, so guessing is expensive. SHA-256 is too fast.**
4. Why is `proxy.ts` not enough for security? **It only sees URLs and can miss paths or be bypassed. Real checks belong near the data (DAL, actions, API routes).**
5. Why must a Server Action check the user even if the page is protected? **A Server Action is a public endpoint that can be called directly.**
6. Why check ownership inside the Prisma `where` instead of in an `if`? **The database does it for you, so a forgotten check cannot leak or delete another user's data.**
7. Why do we keep the role in the database and not in the JWT? **A role change or a deleted user takes effect immediately, instead of when the token expires.**
8. What is an open redirect, and how do we avoid it? **A redirect to a URL the attacker chose. We only allow paths that start with `/module-08/`.**
9. What is the main drawback of stateless JWT sessions? **They cannot be revoked before they expire without extra work (like `tokenVersion` or database sessions).**
10. 401 or 403? **401 when not logged in, 403 when logged in but not allowed.**

---

## 24. Progress tracker

**Learned so far:**

- Module 1: setup, Git, folder routes, layouts, `<Link>`
- Module 2: dynamic routes, loading/error/not-found, server vs client components
- Module 3: server fetching, Server Actions, server-side validation
- Module 4: static vs dynamic, revalidate, streaming, Tailwind, UI kit, fonts, images, metadata
- Module 5: client forms, Zod, Route Handlers, cookies, env vars, CORS
- Module 6: MongoDB with Mongoose in Next.js
- Module 7: PostgreSQL on Neon with Prisma 7
- Module 8: sessions, password hashing, DAL, `proxy.ts`, roles, ownership, Better Auth overview

**Coming next:**

- Module 9: real app features and data on the client (file upload, email and password reset, charts, CSV export, infinite scroll, TanStack Query)
- Module 10: testing, performance, capstone projects and deployment to Vercel

---

## 25. Checklist and Git

- [ ] `SESSION_SECRET` in `.env.local` (and **not** in `git status`)
- [ ] Migration `add_users_notes` created and committed
- [ ] Signup, login, logout work, and the cookie is `HttpOnly`
- [ ] Wrong password gives the generic message, and the rate limit works
- [ ] Notes are private, and you tested another user cannot delete yours
- [ ] Admin page works after changing the role in Prisma Studio
- [ ] API returns 401 and 403 correctly
- [ ] You proved the pages still protect themselves without `proxy.ts`
- [ ] Team Tasks mini project done
- [ ] Errors and fixes written at the bottom of this file

```bash
cd "/Users/alomgir/Desktop/Claude Learning/nextjs-fullstack"
git status
git add .
git commit -m "module 8: authentication and authorization"
git tag module-08-done
git push origin main --tags
```

Check `git status` first. `.env.local` must **not** appear.

### My own notes (errors I hit and how I fixed them)

- 

**Next:** Module 9: real app features and data on the client.