# Module 9: Real App Features and Data on the Client

**Save this file as:** `notes/module-09.md`
**Your practice code goes in:** `practice/src/app/module-09/` and `practice/src/app/api/module-09/`
**Shared code goes in:** `practice/src/lib/` and `practice/src/components/module-09/`

**Before you start:** finish Module 8. This module builds on your users, the `requireUser()` and `requireAdmin()` helpers, and the notes from Module 8. Every feature below is **protected**, because real features need a user.

**What you will learn:** file upload with validation (an avatar), a storage helper that works locally and in production, sending email with Resend, a full password reset flow (hashed one-time tokens), charts with Recharts, CSV export (with escaping and CSV injection protection), cursor pagination, and client-side data with TanStack Query (infinite scroll, mutations, cache invalidation). Also when to fetch on the server and when on the client.

**What you will build:** a profile page with avatar upload, forgot and reset password, an admin stats page with charts and a CSV download, and an infinite-scrolling notes feed. Then a Photo Gallery mini project.

## Contents

1. Server or client data?
2. File upload, the safe way
3. Email with Resend
4. Password reset flow
5. Charts
6. CSV export
7. Cursor pagination
8. TanStack Query
9. In Express, you would...
10. Build: setup
11. Build: storage and avatar upload
12. Build: email and password reset
13. Build: admin stats (charts and CSV)
14. Build: the notes API (cursor)
15. Build: the infinite feed
16. Try it
17. Line-by-line explanation
18. Other ways
19. Challenges and mini project
20. Common errors
21. Self-check questions and answers
22. Progress tracker
23. Checklist and Git

---

## 1. Server or client data?

Since Module 2 you know that server components can read data directly. So when do you fetch on the client?

| Use a **server component** when... | Use **client-side fetching** (TanStack Query) when... |
|---|---|
| the data is the page's main content | the user keeps interacting (infinite scroll, live search, filters) |
| it should be in the first HTML (fast, good for SEO) | you need to refresh in the background (polling, on window focus) |
| it needs no user interaction after loading | you need a cache shared by many components |
| it can read the database directly | you update the list after actions (mutations) and want it to refresh |

Rule of thumb: **start on the server. Move to the client only where the user interaction demands it.**

---

## 2. File upload, the safe way

Users can send anything. Treat every upload as hostile.

- **Limit the size** and check it on the server. (Server Actions accept about 1 MB of data by default, so our avatars are limited to 800 KB. See "Other ways" for larger files.)
- **Do not trust `file.type` or the file name.** The browser sets them, and an attacker can lie. Check the **first bytes** of the file ("magic numbers"). A PNG starts with `89 50 4E 47`, a JPEG with `FF D8 FF`, a WebP with `RIFF....WEBP`.
- **Make your own file name** (a random UUID). Never use the user's file name (path tricks like `../../`, or overwriting other files).
- **Only allow the types you need.** We allow PNG, JPEG and WebP. We do not allow SVG, because an SVG can contain scripts.
- **Check who is uploading.** Upload actions call `requireUser()`.
- **Do not store files in your database or in the server's disk in production.** Serverless disks are temporary. Use object storage (Vercel Blob, S3, Cloudinary). You store only the **URL**.

Our storage helper has one function, `saveAvatar`. In development, with no token, it writes to `public/uploads/`. With `BLOB_READ_WRITE_TOKEN` set, it uploads to **Vercel Blob**. The rest of the app does not care which one is used.

---

## 3. Email with Resend

Resend is a service with a simple Node SDK and a free plan.

- `resend.emails.send({ from, to, subject, html, text })` returns **`{ data, error }`**. It does not throw for API errors, so always check `error`.
- For testing, use the sender **`onboarding@resend.dev`**. With it you can send **only to the email address of your own Resend account** (and to the test address `delivered@resend.dev`).
- To send to **anyone**, you must verify your own domain in Resend (add DNS records, and wait from 15 minutes up to 72 hours).
- The API key is a **secret**. Keep it in `.env.local`, never in a `NEXT_PUBLIC_` variable.
- **Escape user text** you put inside HTML emails (a name like `<script>` must not become HTML).
- Do not make the user wait for the email. Next.js has `after()` from `next/server`, which runs a task **after** the response is sent.
- Our helper prints the email to the terminal when `RESEND_API_KEY` is missing, so you can build and test the flow without an account.

---

## 4. Password reset flow

The safe way, step by step:

1. User enters their email.
2. The server always answers the same ("If that email has an account, we sent a link"). It must not reveal whether the email exists.
3. If the user exists, make a **random token** (32 random bytes, as 64 hex characters).
4. Store only the **SHA-256 hash** of the token, the user ID and an **expiry** (1 hour). If your database leaks, the stored hashes are useless for resetting passwords.
5. Email a link containing the **raw token**.
6. When the link is opened and a new password is submitted: hash the token, find the row, check it has not expired.
7. In **one transaction**: save the new password hash and delete all the user's tokens (**single use**).
8. Rate limit the "forgot" request.

(With our stateless JWT sessions, old sessions stay valid until they expire. A real app also invalidates them. That is the `tokenVersion` idea from Module 8's challenges.)

---

## 5. Charts

**Recharts** draws charts with React components (`BarChart`, `LineChart`, `PieChart`...). It needs the browser, so chart components are **client components**. The server prepares the numbers and passes **plain data** as props (the same pattern as `AuthorForm` in Module 6).

`ResponsiveContainer` makes the chart fill its parent. The parent **must have a height** (for example `h-64`), or the chart is invisible.

---

## 6. CSV export

A Route Handler can return a file instead of JSON:

- `Content-Type: text/csv; charset=utf-8`
- `Content-Disposition: attachment; filename="users.csv"` makes the browser download it.

Two rules for building CSV text:

1. **Quote and escape:** a cell with a comma, quote or new line goes in double quotes, and a `"` becomes `""`.
2. **CSV injection:** a cell that starts with `=`, `+`, `-` or `@` can run as a formula in Excel. Put a `'` in front of such cells.

Also: protect the route (admin only), and never export secret columns like `passwordHash`.

---

## 7. Cursor pagination

Page numbers (skip and take, Module 6) get slow on huge tables and can show duplicates when items are added while the user scrolls. **Cursor (keyset) pagination** says "give me the next 10 items **older than this ID**":

```ts
where: { userId, id: { lt: cursor } },
orderBy: { id: "desc" },
take: limit + 1,
```

Ask for one extra row (`limit + 1`). If you get it, there is a next page. The cursor for the next page is the **last returned item's id**. It works well with infinite scroll.

---

## 8. TanStack Query

A library for **client-side server state**: it fetches, caches, refreshes and updates data for you.

- **`QueryClientProvider`:** gives every component access to the cache. It is a client component, and we create the client **once** with `useState`.
- **`useInfiniteQuery`:** a list that loads page after page. You give it `queryKey`, `queryFn`, `initialPageParam` and `getNextPageParam` (return `null` or `undefined` when there is no next page).
- **`useMutation`:** for changes (POST, DELETE). After success, call **`invalidateQueries`** so the list refetches.
- **Query keys** (like `["notes"]`) name the cached data.
- **`staleTime`:** how long data counts as fresh.
- **IntersectionObserver:** a browser tool that tells you when an element appears on screen. An empty "sentinel" `<div>` at the end of the list triggers `fetchNextPage`.

---

## 9. In Express, you would...

```js
const upload = multer({ limits: { fileSize: 800 * 1024 } });   // uploads
app.post("/avatar", requireAuth, upload.single("avatar"), saveAvatar);

const transporter = nodemailer.createTransport({ /* SMTP */ }); // email
await transporter.sendMail({ to, subject, html });

app.get("/export/users.csv", requireAdmin, async (req, res) => { // CSV
  res.type("text/csv").attachment("users.csv").send(toCsv(await User.find()));
});
```

- **Uploads:** Express uses `multer` to parse multipart data. Next.js gives you a `File` in `formData` already.
- **Email:** `nodemailer` with SMTP, or a service SDK. Resend works in both.
- **CSV and JSON routes:** the same idea as Route Handlers.
- **Charts and TanStack Query:** these run in the **browser**, so they are the same in a React app with an Express API.
- **Where the difference is:** in Next.js, a server component can prepare chart data directly from the database, with no API call. In a React and Express app, the chart component fetches from your API.
- **Disk storage:** Express servers often keep uploads on disk. Serverless Next.js cannot, so you use object storage.
- **When each is better:** the same reasons as before. A standalone Express API is better when mobile apps and other clients share it.

---

## 10. Build: setup

From `practice/`:

```bash
npm install resend @vercel/blob @tanstack/react-query recharts
```

Add to `.env.local`:

```
APP_URL=http://localhost:3000
EMAIL_FROM=onboarding@resend.dev
```

These two are **optional** (add them when you have the accounts; without them everything still works in development):

```
RESEND_API_KEY=re_xxxxxxxxx
BLOB_READ_WRITE_TOKEN=vercel_blob_rw_xxxxx
```

Add the **names** to `.env.example`:

```
APP_URL=http://localhost:3000
EMAIL_FROM=onboarding@resend.dev
RESEND_API_KEY=
BLOB_READ_WRITE_TOKEN=
```

Add a line to the root `.gitignore` (local uploads must not be committed):

```
**/public/uploads
```

Update `prisma/schema.prisma`. **Add** `avatarUrl` and `resetTokens` to the existing `User` model, and add the new model:

```prisma
model User {
  id           Int      @id @default(autoincrement())
  name         String
  email        String   @unique
  passwordHash String
  role         Role     @default(USER)
  avatarUrl    String?
  notes        Note[]
  resetTokens  PasswordResetToken[]
  createdAt    DateTime @default(now())
}

model PasswordResetToken {
  id        Int      @id @default(autoincrement())
  tokenHash String   @unique
  userId    Int
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  expiresAt DateTime
  createdAt DateTime @default(now())

  @@index([userId])
}
```

Then:

```bash
npx prisma migrate dev --name add_avatar_and_reset_tokens
npx prisma generate
```

Restart `npm run dev`. In `src/proxy.ts`, add the new protected pages to the `matcher` (only these three; `forgot` and `reset` must stay public):

```ts
export const config = {
  matcher: [
    "/module-08/dashboard/:path*",
    "/module-08/admin/:path*",
    "/module-08/login",
    "/module-08/signup",
    "/module-09/profile/:path*",
    "/module-09/feed/:path*",
    "/module-09/stats/:path*",
  ],
};
```

Files:

```
src/
├── lib/
│   ├── storage.ts
│   ├── email.ts
│   ├── csv.ts
│   └── schemas/account.ts
├── components/module-09/
│   ├── Providers.tsx
│   ├── AvatarForm.tsx
│   ├── AccountForms.tsx
│   ├── NotesFeed.tsx
│   └── BarChartCard.tsx
└── app/
    ├── module-09/
    │   ├── layout.tsx
    │   ├── account-actions.ts
    │   ├── profile/{page.tsx, actions.ts}
    │   ├── forgot/page.tsx
    │   ├── reset/page.tsx
    │   ├── feed/page.tsx
    │   └── stats/page.tsx
    └── api/module-09/
        ├── notes/{route.ts, [id]/route.ts}
        └── export/users/route.ts
```

`src/app/module-09/layout.tsx`

```tsx
import Providers from "@/components/module-09/Providers";

export default function Module09Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <Providers>{children}</Providers>;
}
```

`src/components/module-09/Providers.tsx`

```tsx
"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

export default function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } })
  );

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
```

---

## 11. Build: storage and avatar upload

`src/lib/storage.ts`

```ts
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";

const EXTENSIONS = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
} as const;

export type ImageType = keyof typeof EXTENSIONS;

export const MAX_AVATAR_BYTES = 800 * 1024;

export function sniffImageType(bytes: Uint8Array): ImageType | null {
  if (bytes.length < 12) return null;

  const isPng =
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (isPng) return "image/png";

  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (isJpeg) return "image/jpeg";

  const isWebp =
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  if (isWebp) return "image/webp";

  return null;
}

export async function saveAvatar(
  bytes: Uint8Array,
  type: ImageType,
  userId: number
): Promise<string> {
  const fileName = `${userId}-${randomUUID()}.${EXTENSIONS[type]}`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`avatars/${fileName}`, Buffer.from(bytes), {
      access: "public",
      contentType: type,
    });
    return blob.url;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("Set BLOB_READ_WRITE_TOKEN to upload files in production");
  }

  const dir = path.join(process.cwd(), "public", "uploads", "avatars");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, fileName), bytes);
  return `/uploads/avatars/${fileName}`;
}
```

For Vercel Blob you create a **public** store in the Vercel dashboard (**Storage**, **Blob**) and enable the option that adds the read-write token. The access mode of a store cannot be changed later. We do this properly in Module 10. Until then, the local `public/uploads` path works.

`src/app/module-09/profile/actions.ts`

```ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth/dal";
import { MAX_AVATAR_BYTES, saveAvatar, sniffImageType } from "@/lib/storage";

export type UploadState = { error: string };

export async function uploadAvatarAction(
  _prev: UploadState,
  formData: FormData
): Promise<UploadState> {
  const user = await requireUser();

  const file = formData.get("avatar");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose an image first" };
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return { error: "The image must be 800 KB or smaller" };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImageType(bytes);
  if (!type) {
    return { error: "Only PNG, JPEG or WebP images are allowed" };
  }

  try {
    const url = await saveAvatar(bytes, type, user.id);
    await prisma.user.update({ where: { id: user.id }, data: { avatarUrl: url } });
  } catch {
    return { error: "Could not save the image. Try again." };
  }

  revalidatePath("/module-09/profile");
  return { error: "" };
}
```

`src/components/module-09/AvatarForm.tsx`

```tsx
"use client";

import { useActionState } from "react";
import { uploadAvatarAction, type UploadState } from "@/app/module-09/profile/actions";

const initialState: UploadState = { error: "" };

export default function AvatarForm() {
  const [state, formAction, isPending] = useActionState(uploadAvatarAction, initialState);

  return (
    <form action={formAction} className="space-y-2">
      <input
        type="file"
        name="avatar"
        accept="image/png,image/jpeg,image/webp"
        className="block w-full text-sm"
      />
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button
        disabled={isPending}
        className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
      >
        {isPending ? "Uploading..." : "Upload avatar"}
      </button>
    </form>
  );
}
```

`accept` only helps the user pick the right file. The real checks are on the server.

`src/app/module-09/profile/page.tsx`

```tsx
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth/dal";
import AvatarForm from "@/components/module-09/AvatarForm";

export default async function ProfilePage() {
  const user = await requireUser();
  const profile = await prisma.user.findUnique({
    where: { id: user.id },
    select: { avatarUrl: true },
  });

  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-bold">Profile</h1>

      <div className="flex items-center gap-4">
        {profile?.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={profile.avatarUrl}
            alt={`${user.name}'s avatar`}
            className="h-24 w-24 rounded-full object-cover"
          />
        ) : (
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-gray-200 text-3xl text-gray-600">
            {user.name.charAt(0).toUpperCase()}
          </div>
        )}
        <div>
          <p className="font-semibold">{user.name}</p>
          <p className="text-sm text-gray-500">{user.email}</p>
        </div>
      </div>

      <AvatarForm />
    </main>
  );
}
```

We use a plain `<img>` because the avatar can come from two different hosts (your own site or Blob). With `next/image` you would add the Blob host to `images.remotePatterns` (Module 4).

---

## 12. Build: email and password reset

`src/lib/email.ts`

```ts
import { Resend } from "resend";

export function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function appUrl() {
  return process.env.APP_URL ?? "http://localhost:3000";
}

type EmailInput = { to: string; subject: string; html: string; text: string };

export async function sendEmail({ to, subject, html, text }: EmailInput) {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    console.log(`\n[email not sent: no RESEND_API_KEY]\nTo: ${to}\nSubject: ${subject}\n${text}\n`);
    return { ok: true as const };
  }

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from: process.env.EMAIL_FROM ?? "onboarding@resend.dev",
    to,
    subject,
    html,
    text,
  });

  if (error) {
    console.error("Email failed:", error.message);
    return { ok: false as const };
  }
  return { ok: true as const };
}
```

`src/lib/schemas/account.ts`

```ts
import { z } from "zod";
import { passwordSchema } from "@/lib/schemas/auth";

export const forgotSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Enter a valid email" })),
});

export const resetSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/, { error: "This reset link is not valid" }),
  password: passwordSchema,
});
```

`src/app/module-09/account-actions.ts`

```ts
"use server";

import { createHash, randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth/password";
import { appUrl, escapeHtml, sendEmail } from "@/lib/email";
import { rateLimit } from "@/lib/rate-limit";
import { forgotSchema, resetSchema } from "@/lib/schemas/account";
import type { AuthState } from "@/app/module-08/actions";

const HOUR_MS = 60 * 60 * 1000;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function forgotAction(
  _prev: AuthState,
  formData: FormData
): Promise<AuthState> {
  const parsed = forgotSchema.safeParse({
    email: String(formData.get("email") ?? ""),
  });
  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors };
  }

  const { email } = parsed.data;
  const sameAnswer: AuthState = {
    message: "If that email has an account, we sent a reset link. Check your inbox.",
  };

  const limit = rateLimit(`forgot:${email}`, 3, HOUR_MS);
  if (!limit.ok) return sameAnswer;

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true },
  });

  if (user) {
    const token = randomBytes(32).toString("hex");

    await prisma.$transaction([
      prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
      prisma.passwordResetToken.create({
        data: {
          tokenHash: hashToken(token),
          userId: user.id,
          expiresAt: new Date(Date.now() + HOUR_MS),
        },
      }),
    ]);

    const link = `${appUrl()}/module-09/reset?token=${token}`;
    await sendEmail({
      to: email,
      subject: "Reset your password",
      text: `Hi ${user.name},\n\nReset your password here (valid for 1 hour):\n${link}\n\nIf you did not ask for this, ignore this email.`,
      html: `<p>Hi ${escapeHtml(user.name)},</p><p><a href="${link}">Reset your password</a> (valid for 1 hour).</p><p>If you did not ask for this, ignore this email.</p>`,
    });
  }

  return sameAnswer;
}

export async function resetAction(
  _prev: AuthState,
  formData: FormData
): Promise<AuthState> {
  const parsed = resetSchema.safeParse({
    token: String(formData.get("token") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors };
  }

  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(parsed.data.token) },
  });

  if (!record || record.expiresAt < new Date()) {
    return { message: "This reset link is invalid or has expired. Request a new one." };
  }

  const passwordHash = await hashPassword(parsed.data.password);

  await prisma.$transaction([
    prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
    prisma.passwordResetToken.deleteMany({ where: { userId: record.userId } }),
  ]);

  redirect("/module-08/login");
}
```

`src/components/module-09/AccountForms.tsx`

```tsx
"use client";

import { useActionState } from "react";
import type { AuthState } from "@/app/module-08/actions";
import { forgotAction, resetAction } from "@/app/module-09/account-actions";

const initialState: AuthState = {};

export function ForgotForm() {
  const [state, formAction, isPending] = useActionState(forgotAction, initialState);

  return (
    <form action={formAction} className="space-y-3">
      <input
        name="email"
        type="email"
        placeholder="Your email"
        autoComplete="email"
        className="w-full rounded border p-2"
      />
      {state.errors?.email && (
        <p className="text-sm text-red-600">{state.errors.email[0]}</p>
      )}
      {state.message && <p className="text-sm text-green-700">{state.message}</p>}
      <button
        disabled={isPending}
        className="w-full rounded bg-black px-4 py-2 text-white disabled:opacity-50"
      >
        {isPending ? "Sending..." : "Send reset link"}
      </button>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, formAction, isPending] = useActionState(resetAction, initialState);

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="token" value={token} />
      <input
        name="password"
        type="password"
        placeholder="New password"
        autoComplete="new-password"
        className="w-full rounded border p-2"
      />
      {state.errors?.password && (
        <p className="text-sm text-red-600">{state.errors.password[0]}</p>
      )}
      {state.errors?.token && (
        <p className="text-sm text-red-600">{state.errors.token[0]}</p>
      )}
      {state.message && <p className="text-sm text-red-600">{state.message}</p>}
      <button
        disabled={isPending}
        className="w-full rounded bg-black px-4 py-2 text-white disabled:opacity-50"
      >
        {isPending ? "Saving..." : "Set new password"}
      </button>
    </form>
  );
}
```

`src/app/module-09/forgot/page.tsx`

```tsx
import { ForgotForm } from "@/components/module-09/AccountForms";

export default function ForgotPage() {
  return (
    <main className="mx-auto max-w-sm space-y-4 p-6">
      <h1 className="text-2xl font-bold">Forgot your password?</h1>
      <ForgotForm />
    </main>
  );
}
```

`src/app/module-09/reset/page.tsx`

```tsx
import { ResetForm } from "@/components/module-09/AccountForms";

type Props = { searchParams: Promise<{ token?: string }> };

export default async function ResetPage({ searchParams }: Props) {
  const { token = "" } = await searchParams;

  return (
    <main className="mx-auto max-w-sm space-y-4 p-6">
      <h1 className="text-2xl font-bold">Choose a new password</h1>
      <ResetForm token={token} />
    </main>
  );
}
```

### Two small edits to Module 8 files

In the login page (`src/app/module-08/login/page.tsx`), add a link under the form:

```tsx
<Link href="/module-09/forgot" className="text-sm text-blue-600 underline">
  Forgot your password?
</Link>
```

In `signupAction` (`src/app/module-08/actions.ts`), send a welcome email **after the response** with `after()`. Add the imports at the top:

```ts
import { after } from "next/server";
import { escapeHtml, sendEmail } from "@/lib/email";
```

and, right after `await createSession(userId);`:

```ts
after(() =>
  sendEmail({
    to: email,
    subject: "Welcome!",
    text: `Hi ${name}, your account is ready.`,
    html: `<p>Hi ${escapeHtml(name)}, your account is ready.</p>`,
  })
);
```

`after()` runs your function after the redirect response is sent, so a slow email service never slows the signup.

---

## 13. Build: admin stats (charts and CSV)

`src/lib/csv.ts`

```ts
type Cell = string | number | null;

function escapeCell(value: Cell): string {
  let text = value === null ? "" : String(value);

  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    text = `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function toCsv(header: string[], rows: Cell[][]): string {
  const lines = [header, ...rows].map((row) => row.map(escapeCell).join(","));
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}
```

The first character `\uFEFF` is a byte-order mark that helps Excel read UTF-8 letters correctly.

`src/app/api/module-09/export/users/route.ts`

```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/dal";
import { toCsv } from "@/lib/csv";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "Not logged in" }, { status: 401 });
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json({ message: "Admins only" }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      _count: { select: { notes: true } },
    },
    orderBy: { id: "asc" },
  });

  const csv = toCsv(
    ["id", "name", "email", "role", "notes", "created_at"],
    users.map((u) => [u.id, u.name, u.email, u.role, u._count.notes, u.createdAt.toISOString()])
  );

  const day = new Date().toISOString().slice(0, 10);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="users-${day}.csv"`,
    },
  });
}
```

`src/components/module-09/BarChartCard.tsx`

```tsx
"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type Point = { label: string; value: number };

export default function BarChartCard({
  title,
  data,
}: {
  title: string;
  data: Point[];
}) {
  return (
    <section className="rounded border p-4">
      <h2 className="mb-2 font-semibold">{title}</h2>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="label" />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="value" fill="#2563eb" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
```

`src/app/module-09/stats/page.tsx`

```tsx
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/dal";
import BarChartCard from "@/components/module-09/BarChartCard";

export default async function StatsPage() {
  await requireAdmin();

  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - 6);

  const [recentUsers, topWriters] = await Promise.all([
    prisma.user.findMany({
      where: { createdAt: { gte: since } },
      select: { createdAt: true },
    }),
    prisma.user.findMany({
      select: { name: true, _count: { select: { notes: true } } },
      orderBy: { notes: { _count: "desc" } },
      take: 8,
    }),
  ]);

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(since);
    d.setUTCDate(since.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });

  const counts = new Map(days.map((day) => [day, 0]));
  for (const u of recentUsers) {
    const key = u.createdAt.toISOString().slice(0, 10);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const signups = days.map((day) => ({ label: day.slice(5), value: counts.get(day) ?? 0 }));
  const notesPerUser = topWriters.map((u) => ({ label: u.name, value: u._count.notes }));

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-6">
      <h1 className="text-2xl font-bold">Stats</h1>

      <BarChartCard title="Signups, last 7 days (UTC)" data={signups} />
      <BarChartCard title="Notes per user" data={notesPerUser} />

      <a
        href="/api/module-09/export/users"
        className="inline-block rounded border px-4 py-2"
      >
        Download users as CSV
      </a>
    </main>
  );
}
```

A plain `<a href>` is right for a download: the browser sends your session cookie, and the `Content-Disposition` header makes it save the file.

---

## 14. Build: the notes API (cursor)

`src/app/api/module-09/notes/route.ts`

```ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/dal";
import { noteSchema } from "@/lib/schemas/auth";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "Not logged in" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const limit = Math.min(
    20,
    Math.max(1, Number.parseInt(searchParams.get("limit") ?? "10", 10) || 10)
  );
  const cursorValue = Number.parseInt(searchParams.get("cursor") ?? "", 10);
  const cursor = Number.isInteger(cursorValue) && cursorValue > 0 ? cursorValue : null;

  const rows = await prisma.note.findMany({
    where: { userId: user.id, ...(cursor ? { id: { lt: cursor } } : {}) },
    orderBy: { id: "desc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit).map((n) => ({
    id: n.id,
    title: n.title,
    createdAt: n.createdAt.toISOString(),
  }));

  return NextResponse.json({
    items,
    nextCursor: hasMore ? items[items.length - 1].id : null,
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "Not logged in" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Body must be valid JSON" }, { status: 400 });
  }

  const parsed = noteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Validation failed", errors: z.flattenError(parsed.error).fieldErrors },
      { status: 400 }
    );
  }

  const note = await prisma.note.create({
    data: { title: parsed.data.title, userId: user.id },
  });

  return NextResponse.json(
    { id: note.id, title: note.title, createdAt: note.createdAt.toISOString() },
    { status: 201 }
  );
}
```

`src/app/api/module-09/notes/[id]/route.ts`

```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/dal";

type Context = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "Not logged in" }, { status: 401 });
  }

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ message: "Invalid note id" }, { status: 400 });
  }

  const result = await prisma.note.deleteMany({ where: { id, userId: user.id } });
  if (result.count === 0) {
    return NextResponse.json({ message: "Note not found" }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}
```

---

## 15. Build: the infinite feed

`src/components/module-09/NotesFeed.tsx`

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

type NoteItem = { id: number; title: string; createdAt: string };
type NotesPage = { items: NoteItem[]; nextCursor: number | null };

async function fetchNotes(cursor: number | null): Promise<NotesPage> {
  const params = new URLSearchParams({ limit: "10" });
  if (cursor) params.set("cursor", String(cursor));

  const res = await fetch(`/api/module-09/notes?${params.toString()}`);
  if (!res.ok) throw new Error("Could not load notes");
  return res.json();
}

export default function NotesFeed() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const sentinel = useRef<HTMLDivElement>(null);

  const notes = useInfiniteQuery({
    queryKey: ["notes"],
    queryFn: ({ pageParam }) => fetchNotes(pageParam),
    initialPageParam: null as number | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = notes;

  useEffect(() => {
    const element = sentinel.current;
    if (!element) return;

    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
        fetchNextPage();
      }
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const addNote = useMutation<NoteItem, Error, string>({
    mutationFn: async (value) => {
      const res = await fetch("/api/module-09/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: value }),
      });
      if (!res.ok) throw new Error("Could not add the note");
      return res.json();
    },
    onSuccess: () => {
      setTitle("");
      queryClient.invalidateQueries({ queryKey: ["notes"] });
    },
  });

  const deleteNote = useMutation<void, Error, number>({
    mutationFn: async (id) => {
      const res = await fetch(`/api/module-09/notes/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Could not delete the note");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notes"] }),
  });

  const items = notes.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim()) addNote.mutate(title);
        }}
        className="flex gap-2"
      >
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New note"
          className="flex-1 rounded border p-2"
        />
        <button
          disabled={addNote.isPending}
          className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
        >
          {addNote.isPending ? "Adding..." : "Add"}
        </button>
      </form>
      {addNote.error && <p className="text-red-600">{addNote.error.message}</p>}

      {notes.isPending && <p className="text-gray-500">Loading...</p>}
      {notes.isError && (
        <p className="text-red-600">
          {notes.error.message}{" "}
          <button onClick={() => notes.refetch()} className="underline">
            Try again
          </button>
        </p>
      )}

      <ul className="space-y-2">
        {items.map((note) => (
          <li key={note.id} className="flex items-center justify-between rounded border p-3">
            <div>
              <p>{note.title}</p>
              <p className="text-xs text-gray-500">
                {new Date(note.createdAt).toLocaleString()}
              </p>
            </div>
            <button
              onClick={() => deleteNote.mutate(note.id)}
              disabled={deleteNote.isPending}
              className="text-red-600 disabled:opacity-50"
            >
              Delete
            </button>
          </li>
        ))}
      </ul>

      <div ref={sentinel} className="h-8 text-center text-sm text-gray-500">
        {isFetchingNextPage
          ? "Loading more..."
          : hasNextPage
            ? ""
            : items.length > 0
              ? "No more notes"
              : ""}
      </div>
    </div>
  );
}
```

`src/app/module-09/feed/page.tsx`

```tsx
import { requireUser } from "@/lib/auth/dal";
import NotesFeed from "@/components/module-09/NotesFeed";

export default async function FeedPage() {
  await requireUser();

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6">
      <h1 className="text-2xl font-bold">My notes (infinite scroll)</h1>
      <NotesFeed />
    </main>
  );
}
```

The page is a **server component** that protects the route. The feed inside it is a **client component** that fetches pages from the API.

---

## 16. Try it

1. **Avatar:** open `/module-09/profile`, upload a small PNG or JPEG. The avatar appears. Check that the file is in `public/uploads/avatars/`. Try a file bigger than 800 KB, then rename a `.txt` file to `.png` and upload it. Both must be rejected (the second is stopped by the magic-number check).
2. **Reset password:** open `/module-09/forgot` and enter your email. Look at the **terminal** where `npm run dev` runs. You will see the email text with the link. Open the link, set a new password, then log in with it. Open the same link again: it must say it is invalid (single use).
3. **Real email (optional):** create a Resend account, make an API key, and add `RESEND_API_KEY` to `.env.local`. With `onboarding@resend.dev` it only reaches the email you registered with Resend. Restart the server.
4. **Stats:** log in as an admin and open `/module-09/stats`. Look at the charts, then download the CSV and open it. Log in as a normal user and open the same URL: you are redirected. Open `/api/module-09/export/users` as a normal user: 403.
5. **Feed:** open `/module-09/feed`. Add 25 notes (add them quickly, or create them in Prisma Studio). Scroll to the bottom and watch more load. Open DevTools, **Network**, and see the requests with `?cursor=`. Add and delete notes and see the list refresh.
6. **Logged out:**

```bash
curl -i "http://localhost:3000/api/module-09/notes"
curl -i http://localhost:3000/api/module-09/export/users
```

Both return `401`.

---

## 17. Line-by-line explanation

### `storage.ts`

- `as const`: makes the object's values exact types, so `keyof typeof EXTENSIONS` is the union `"image/png" | "image/jpeg" | "image/webp"`.
- `sniffImageType`: compares the first bytes to the known signatures. `bytes.length < 12` stops short files.
- `randomUUID()`: a random, unguessable file name, so users cannot overwrite each other or use path tricks.
- `put(path, body, { access: "public", contentType })`: uploads to Vercel Blob and returns an object with `url`.
- `Buffer.from(bytes)`: converts our byte array to a Node buffer.
- `path.join(process.cwd(), "public", ...)`: the folder on disk that Next.js serves as `/uploads/...` in development.
- In production without a token, we **throw** instead of silently writing to a temporary disk.

### `profile/actions.ts`

- `requireUser()` first: only logged-in users can upload, even through a direct POST.
- `file instanceof File`: `formData.get` can return text, a file or `null`.
- Size first, then content: cheap checks before expensive ones.
- `file.arrayBuffer()`: reads the file bytes.
- `try/catch`: a storage or database failure becomes a friendly error, not a crash.

### `email.ts`

- `escapeHtml`: turns `<` into `&lt;` and so on, so a name cannot inject HTML into the email.
- No key: the helper prints the email to the terminal and reports success, so local development needs no account.
- `{ error }`: Resend returns errors instead of throwing.
- `as const` on `ok: true`: the return type is easy to check (`result.ok`).

### `account-actions.ts`

- `randomBytes(32).toString("hex")`: a cryptographically random 64-character token.
- `createHash("sha256")`: we store only the hash. The raw token exists only in the email.
- `sameAnswer`: the same message whether the email exists or not, and also when rate limited.
- `$transaction([deleteMany, create])`: remove old tokens and create the new one together.
- `record.expiresAt < new Date()`: expired links fail.
- Final transaction: new password and deleting all of the user's tokens happen together, so a token works only once.
- `redirect` is last and outside any `try/catch`.
- `import type { AuthState }`: reuse the state type from Module 8.

### `csv.ts`

- First regex: cells that start with a formula character get a `'` prefix (CSV injection protection).
- Second regex: cells with commas, quotes or new lines are wrapped in quotes, and inner quotes are doubled.
- `\r\n` line breaks are the CSV standard.

### CSV route

- `new NextResponse(csv, { headers })`: a text body with download headers.
- We select only safe columns. No `passwordHash`.

### `BarChartCard.tsx`

- `"use client"`: Recharts needs the browser.
- `h-64` on the parent: `ResponsiveContainer` takes its size from it.
- `dataKey="label"` and `dataKey="value"`: which fields of each data point to use.
- `allowDecimals={false}`: counts are whole numbers.

### `stats/page.tsx`

- `setUTCHours(0,0,0,0)` and `setUTCDate(...)`: day boundaries in UTC, so the buckets match the `toISOString()` dates.
- `Map` of day to count: start every day at 0 so empty days still appear.
- `orderBy: { notes: { _count: "desc" } }`: sort users by how many notes they have.
- The server turns everything into `{ label, value }` plain objects before passing them to the client chart.

### Notes API

- `where: { id: { lt: cursor } }`: "older than the cursor".
- `take: limit + 1` and `hasMore`: the extra row tells us if another page exists. We return only `limit` items.
- `nextCursor`: the **last returned** item's id.
- `createdAt.toISOString()`: dates become strings in JSON, so the client type says `string`.
- DELETE uses `deleteMany({ where: { id, userId } })`: ownership inside the query, and `count === 0` means "not found or not yours" (a 404 that does not reveal which).

### `NotesFeed.tsx`

- `QueryClient` lives in `Providers`, and `useQueryClient()` gives access to it.
- `initialPageParam: null as number | null`: the first request has no cursor.
- `getNextPageParam: lastPage => lastPage.nextCursor`: `null` means no more pages.
- `data.pages.flatMap(p => p.items)`: joins all loaded pages into one list.
- The `useEffect` creates an `IntersectionObserver` for the sentinel. It calls `fetchNextPage()` when the sentinel is visible, and the cleanup function disconnects it.
- `useMutation` returns `mutate`, `isPending` and `error`.
- `invalidateQueries({ queryKey: ["notes"] })`: marks the cached list as old, so it refetches from the first page.
- `res.ok` is checked, because `fetch` does not throw on a 404 or 500.

---

## 18. Other ways

**Larger uploads (client uploads):** the browser sends the file **directly** to storage and your server only creates a short-lived upload token. With Vercel Blob this uses `upload()` from `@vercel/blob/client` plus a token route. It avoids the request size limit of Server Actions (about 1 MB by default) and of Vercel Functions (4.5 MB). There is also a `serverActions.bodySizeLimit` setting in `next.config.ts` to raise the Server Action limit. Check the docs for your version before using it.

**Other storage:** Cloudinary (also resizes images), UploadThing (made for Next.js), AWS S3 (most flexible, most setup). Our `saveAvatar` hides this choice in one function, so switching means changing one file.

**Email alternatives:** Nodemailer with an SMTP server, SendGrid, Postmark, Amazon SES. **React Email** lets you write email templates as React components, and Resend can send them with the `react` option instead of `html`.

**SWR instead of TanStack Query:**

```tsx
const { data, size, setSize } = useSWRInfinite(getKey, fetcher);
```

SWR is smaller and simpler. TanStack Query has more features (mutations, devtools, finer cache control). For a big app, TanStack Query is the usual choice.

**Server-rendered first page, then client takes over:** render the first page of notes in the server component and pass it as `initialData` to TanStack Query. The user sees content at once (no "Loading..."), and the client takes over for more pages. This is a good challenge.

**Charts alternatives:** Chart.js (`react-chartjs-2`), Nivo, Visx. Or draw simple bars with plain CSS, for charts that are not interactive.

**Streaming a very large CSV:** return a `ReadableStream` from the Route Handler and write rows in batches, so you never keep the whole file in memory.

**Page-number pagination vs cursor:** page numbers allow "jump to page 7" and are simpler. Cursors are better for feeds and large tables.

---

## 19. Challenges and mini project

1. Show the avatar next to the user's name in the Module 8 dashboard header.
2. Add **optimistic delete** to `NotesFeed`: remove the note from the cache at once with `onMutate`, and put it back in `onError`.
3. Show a "Load more" button as well as the automatic loading (better for keyboard users).
4. Pass the first page from the server as `initialData` to the feed.
5. Add a third chart: notes created per day for the last 7 days.
6. Add a **password changed** email after a successful reset.
7. Add a rule that a reset also invalidates old sessions (`tokenVersion` from Module 8's challenges).

### Mini project: Photo Gallery

- Model `Photo`: id, url, caption, userId (relation to `User`), createdAt.
- A page where a logged-in user uploads **one photo with a caption** (reuse `sniffImageType`, a limit of 800 KB, and a `savePhoto` function in `storage.ts`).
- An **infinite-scrolling gallery** of the user's photos (cursor API, `useInfiniteQuery`, a grid layout using the `Image` or `<img>` tag), with a **delete** button (optimistic) that also deletes the stored file or at least the row.
- An admin page with a **chart** of uploads per day (last 14 days) and a **CSV export** of all photos (id, user email, caption, url, created_at).
- When an admin deletes someone else's photo, the owner gets an **email** (sent with `after()`).
- All routes check the user in the DAL and API handlers.

Commit message: `module 9: mini project - photo gallery`

---

## 20. Common errors

- **Upload is rejected without a clear reason, or "Body exceeded 1 MB limit":** the file is too big for Server Actions. Keep it under 800 KB or use client uploads.
- **Image does not show:** the file was not written (check `public/uploads/avatars/`), or `avatarUrl` is empty because the upload failed. Restart the dev server if a file added to `public` is not served.
- **`@vercel/blob` error about a missing token:** `BLOB_READ_WRITE_TOKEN` is not set or the store was created without the token option. Remove the variable to use the local fallback in development.
- **Blob: "access" mismatch:** a **public** store needs `access: "public"`. The access mode is fixed when you create the store.
- **No email arrives:** without `RESEND_API_KEY` the email is only printed in the terminal. With `onboarding@resend.dev`, you can only send to your own Resend account email.
- **Reset link says invalid:** the link was already used, it is older than 1 hour, or `APP_URL` is wrong.
- **Chart is invisible:** the parent of `ResponsiveContainer` has no height.
- **Recharts install warns about peer dependencies:** tell me the exact message, and we will fix it. (Recharts 3 supports React 19.)
- **"No QueryClient set":** the component is outside `Providers`. The `module-09/layout.tsx` wraps all Module 9 pages.
- **Hooks error:** `NotesFeed` and `BarChartCard` need `"use client"`.
- **Feed does not load more:** `nextCursor` is always `null`, or the sentinel has no height, or the list is too short to scroll (add more notes).
- **Duplicates or missing items when scrolling:** using page numbers while data changes. We use cursors for that reason.
- **CSV opens as one column in Excel:** the delimiter depends on the computer's region. Try "Data, From Text/CSV" and pick comma.
- **CSV shows strange letters:** the `\uFEFF` marker is missing.

---

## 21. Self-check questions and answers

1. When should data be fetched on the server and when on the client? **Server for the main page content. Client when the user keeps interacting (infinite scroll, live filters, mutations) or you need background refresh.**
2. Why do we check the first bytes of an uploaded file? **`file.type` and the file name come from the browser and can be faked. The first bytes show the real type.**
3. Why do we ignore the user's file name? **It can contain path tricks or overwrite other files. We make our own random name.**
4. Why store only the hash of the reset token? **If the database leaks, the hashes cannot be used to reset passwords.**
5. Why answer the same message for "email exists" and "email does not exist"? **So attackers cannot find out which emails are registered.**
6. What does `after()` do? **Runs a task after the response is sent, so slow work (like email) does not slow the user.**
7. What is CSV injection? **A cell starting with `=`, `+`, `-` or `@` can run as a formula in a spreadsheet. We prefix such cells with `'`.**
8. Why use cursor pagination for an infinite feed? **It stays correct when items are added or removed, and it is fast on large tables.**
9. What does `invalidateQueries` do? **Marks cached data as old so it is fetched again.**
10. Why must chart components be client components? **They need the browser to draw. The server passes plain data.**

---

## 22. Progress tracker

**Learned so far:**

- Module 1 to 5: Next.js basics, rendering, UI, forms and Route Handlers
- Module 6: MongoDB with Mongoose in Next.js
- Module 7: PostgreSQL on Neon with Prisma 7
- Module 8: authentication, authorization, DAL, `proxy.ts`, Better Auth overview
- Module 9: uploads, email, password reset, charts, CSV, cursor pagination, TanStack Query

**Coming next:**

- Module 10: testing, performance, error handling and logging, security headers, capstone projects, and deployment to Vercel (with Neon, Atlas, Blob and Resend in production)

---

## 23. Checklist and Git

- [ ] Migration `add_avatar_and_reset_tokens` created and committed
- [ ] Avatar upload works, and bad files are rejected (too big, fake `.png`)
- [ ] `public/uploads` is **not** in `git status`
- [ ] Forgot and reset password work end to end, and the link works only once
- [ ] Stats page shows both charts, and the CSV downloads
- [ ] Feed loads more on scroll, and add and delete refresh the list
- [ ] Unauthenticated API calls return 401
- [ ] Photo Gallery mini project done
- [ ] Errors and fixes written at the bottom of this file

```bash
cd "/Users/alomgir/Desktop/Claude Learning/nextjs-fullstack"
git status
git add .
git commit -m "module 9: uploads, email, reset, charts, csv, infinite feed"
git tag module-09-done
git push origin main --tags
```

Check `git status` first:

- `.env.local` must **not** appear.
- `practice/public/uploads/` must **not** appear.
- `practice/prisma/migrations/` should appear, so commit it.

### My own notes (errors I hit and how I fixed them)

- 

**Next:** Module 10: testing, performance, capstone projects and deployment.