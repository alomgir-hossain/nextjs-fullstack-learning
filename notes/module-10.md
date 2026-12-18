# Module 10: Testing, Quality, Deployment and Capstone Projects

**Save this file as:** `notes/module-10.md`
**Your practice code goes in:** `practice/` (tests, config) and `.github/workflows/` (at the **repo root**)
**Your capstone projects go in:** `projects/<project-name>/`

**Before you start:** finish Module 9. You need the whole practice app, your Neon database, your Atlas cluster, and your GitHub repo with everything pushed.

**What you will learn:** unit tests and component tests with Vitest, end-to-end tests with Playwright, structured logging and error handling (`global-error.tsx`, `instrumentation.ts`), security headers, performance basics (measuring, N+1 queries, bundle size), CI with GitHub Actions, **deploying to Vercel** with Neon, Atlas, Blob and Resend, production database migrations, and how to build and present capstone projects.

**What you will build:** a test suite, a CI pipeline, a live deployment of your practice app, and the starting point of your first capstone.

## Contents

1. What to test (and what not to)
2. Unit and component tests with Vitest
3. End-to-end tests with Playwright
4. Errors and logging in production
5. Security headers and hardening
6. Performance basics
7. CI with GitHub Actions
8. Deployment to Vercel
9. In Express, you would...
10. Build: Vitest setup and tests
11. Build: Playwright and E2E tests
12. Build: errors, logging, instrumentation
13. Build: security headers
14. Build: performance exercise
15. Build: CI workflow
16. Build: deploy the practice app
17. After deployment
18. Line-by-line explanation
19. Other ways
20. Capstone projects
21. Common errors
22. Self-check questions and answers
23. Where to go next
24. Progress tracker
25. Checklist and Git

---

## 1. What to test (and what not to)

Testing has levels. Use each one for what it is good at.

| Level | Tool | Tests | Speed | Use it for |
|---|---|---|---|---|
| **Unit** | Vitest | one function | very fast | pure logic: validation schemas, CSV builder, file sniffing, rate limiter |
| **Component** | Vitest + Testing Library | one client component | fast | clicks, state, what the user sees |
| **End-to-end (E2E)** | Playwright | the whole app in a real browser | slow | the most important user flows: signup, login, create, delete |

Important Next.js facts:

- **Async server components cannot be unit tested** with Vitest (they are not supported by the React test tools yet). Test them through **E2E tests**.
- Do not test the framework or the libraries. Test **your own rules**.
- A few good tests for the **critical flows** are worth more than many tests of trivial code.
- Do not hit your real database from unit tests. Keep unit tests pure.

What to test first in our app: validation schemas, `toCsv`, `sniffImageType`, `rateLimit` (unit), `LikeButton` (component), signup and login flow (E2E).

---

## 2. Unit and component tests with Vitest

- A test file ends with `.test.ts` or `.test.tsx`.
- `describe` groups tests, `it` is one test, `expect(value).toBe(...)` checks a result.
- **Arrange, act, assert:** prepare data, call the code, check the result.
- Component tests use **Testing Library**: render the component, find elements the way a **user** would (by role and text, not by CSS class), then click or type.
- `jsdom` is a fake browser inside Node that Vitest uses for component tests.

---

## 3. End-to-end tests with Playwright

Playwright opens a real browser, clicks and types like a user, and checks what appears.

- It can start your dev server for you (`webServer` in the config).
- Find things by role, label and text (`getByRole`, `getByLabel`), the same way as Testing Library. This also nudges you to write accessible HTML.
- E2E tests **change real data** (our signup test creates a user). Use unique emails, and use a development database, never production.
- Keep E2E tests few and focused on the flows that must never break.

---

## 4. Errors and logging in production

- **Users** should see a **friendly message**, never a stack trace or database error.
- **You** need the **details** in your logs.
- In production, Next.js hides the message of errors thrown in server components. The user sees a generic text and a **`digest`** (an ID). You search your server logs for that digest.
- `error.tsx` (Module 2) handles errors inside a section. **`global-error.tsx`** handles errors in the root layout itself. It must include its own `<html>` and `<body>`.
- **`instrumentation.ts`** with an `onRequestError` function runs whenever a request fails on the server. A good place to log, or to send the error to a service like Sentry.
- **Structured logs** (one JSON object per line) can be searched and filtered by log tools. **Never log** passwords, tokens, cookies, secrets, or full request bodies.
- In API routes, catch unexpected errors, **log the real error**, and answer with a **generic 500**.

---

## 5. Security headers and hardening

Response headers that make browsers safer:

| Header | What it does |
|---|---|
| `X-Content-Type-Options: nosniff` | the browser must not guess file types (blocks some upload tricks) |
| `X-Frame-Options: DENY` | other sites cannot put yours in an iframe (clickjacking) |
| `Referrer-Policy: strict-origin-when-cross-origin` | does not leak full URLs to other sites |
| `Permissions-Policy` | switches off browser features you do not use (camera, microphone) |
| `Strict-Transport-Security` | the browser always uses HTTPS for your site |

**Content Security Policy (CSP)** is the strongest header, but a strict one breaks Next.js unless you use **nonces** (set in `proxy.ts`). Do not paste a CSP from a blog post. Read the Next.js CSP guide when you are ready.

Other hardening habits:

- `npm audit` to see known problems in dependencies. Update regularly.
- Use different secrets in development and production. Rotate a secret if it ever leaks.
- Rate limit login and forgot password with a **shared store** (for example Upstash Redis). Our in-memory limiter works on one server only.
- Allow only the CORS origins you need.
- Atlas and Neon: strong passwords, separate production credentials.

---

## 6. Performance basics

**Measure first.** Do not guess.

- Run a production build (`npm run build` then `npm start`) and open **Chrome DevTools, Lighthouse** in a private window. Look at **LCP** (how fast the main content appears), **CLS** (does the layout jump), and **INP** (how fast clicks respond).
- Read the `next build` output. It lists every route and its size.

**The usual fixes, in order of impact:**

1. **Keep components on the server.** Less JavaScript is sent to the browser.
2. **Use `next/image` and `next/font`** (Module 4).
3. **Cache or make pages static** where the data does not change often (Module 4).
4. **Fix slow queries:** add indexes, `select` only needed fields, paginate.
5. **Avoid the N+1 problem** (see below).
6. **Run independent queries in parallel** with `Promise.all`.
7. **Stream slow parts** with `<Suspense>` (Module 4).
8. **Split heavy client code** (like charts) so it loads only where needed (`next/dynamic`).
9. **Put your function region next to your database** (for example both in the same AWS region). A faraway database makes every request slow.

**The N+1 problem:** one query for a list, then one more query **per item**.

```ts
// Bad: 1 query for books + 1 query per book (N+1)
const books = await prisma.book.findMany();
for (const book of books) {
  const author = await prisma.author.findUnique({ where: { id: book.authorId } });
}

// Good: one query with a join
const books = await prisma.book.findMany({ include: { author: true } });
```

Bundle analysis: Next.js 16 builds with Turbopack by default, and the old webpack-based analyzer plugin may not work. Check the Next.js docs for the current bundle analyzer command before using one.

---

## 7. CI with GitHub Actions

CI (continuous integration) runs your checks automatically on every push and pull request, so broken code is caught before you merge. A workflow is a YAML file in `.github/workflows/`. It must be at the **repository root**, even if your app is in a subfolder.

Our CI runs: install, lint, type check, unit tests. It does **not** need your real database or secrets. (Vercel builds the app on every push anyway.)

---

## 8. Deployment to Vercel

Vercel is made by the creators of Next.js and is the simplest host for it.

**How it works:** you connect your GitHub repo. On every push, Vercel builds your app and deploys it.

- Push to `main` makes a **Production** deployment.
- Push to any other branch or pull request makes a **Preview** deployment with its own URL.
- Every deployment is kept, so you can **roll back** instantly.

**Settings that matter for our repo:**

- **Root Directory:** our app is not at the repo root. Set it to `practice` (and later `projects/<name>`).
- **Build Command:** `npm run vercel-build` (a script we add, below).
- **Node.js version:** choose the newest LTS version Vercel offers (Project Settings, General).
- **Environment variables:** set in the dashboard. Local `.env.local` files are **not** uploaded. Each variable has scopes: Production, Preview, Development.
- **`NEXT_PUBLIC_` variables are baked in at build time.** After changing one, redeploy.

**The database during deployment:**

- `prisma generate` creates the client (our `postinstall` does it).
- `prisma migrate deploy` applies **existing** migration files to the production database. It is the production command. (`migrate dev` is for development only. It can reset data.)
- We run both in the build: `"vercel-build": "prisma generate && prisma migrate deploy && next build"`.
- **Danger:** every build runs the migration on whatever database that environment points to. If Preview and Production share one database, a preview branch can change your production database. So **use separate databases (or Neon branches) for Production and Preview.**
- **Never run `npx prisma db seed` on production.** Our seed deletes all data first.

**Services in production:**

| Service | What to do |
|---|---|
| **Neon** | use a separate branch or project for production. Add the pooled URL as `DATABASE_URL` and the direct URL as `DATABASE_URL_UNPOOLED`. |
| **MongoDB Atlas** | in Network Access, allow `0.0.0.0/0` (Vercel's IP addresses change), and protect with a strong password and a **separate production database user**. |
| **Vercel Blob** | create a **public** store in the project's Storage tab and connect it. `BLOB_READ_WRITE_TOKEN` is added for you. |
| **Resend** | verify your own domain to send to anyone. Without it, only your own email works. |
| **`APP_URL`** | set to your production URL (for reset links). |
| **`SESSION_SECRET`** | a **new** random value for production. |

---

## 9. In Express, you would...

```js
// testing
const request = require("supertest");
test("GET /health", async () => {
  const res = await request(app).get("/health");
  expect(res.status).toBe(200);
});

// logging and headers
app.use(morgan("combined"));
app.use(helmet());

// running in production
// NODE_ENV=production pm2 start server.js    (on a VPS, Render, Railway or Docker)
```

- **Testing:** Express tests call the app with `supertest`. Next.js has no single app object, so unit tests cover functions and Playwright covers whole flows. You can also call a Route Handler function directly in a test.
- **Logging:** Express uses `morgan`, `winston` or `pino`. In Next.js you log with your own small logger (or pino), and Vercel collects the output in **Runtime Logs**.
- **Security headers:** Express uses the `helmet` package. Next.js uses the `headers()` option in `next.config.ts`.
- **Hosting:** Express needs a process that **stays running** (VPS, Render, Docker, `pm2`). Vercel runs your code as **short-lived functions**: no `pm2`, no files that persist, no long background loops, and a new instance may start at any time. That is why we cached connections on `globalThis` and used Blob for files.
- **Background jobs:** a long-running Express server can use `node-cron`. On Vercel you use **Vercel Cron Jobs** (they call one of your routes on a schedule) or a queue service.
- **Environment variables:** Express reads a `.env` file with `dotenv`. Vercel stores them in the dashboard.
- **Why they differ:** Vercel is built for serverless scale and simple deploys. A server you control is built for full control.
- **When each is better:** a VPS or Docker host is better for long-running work, WebSockets, or a fixed monthly cost. Vercel is better for fast deploys, previews and scaling from zero.

---

## 10. Build: Vitest setup and tests

From `practice/`:

```bash
npm install -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/dom @testing-library/jest-dom @testing-library/user-event vite-tsconfig-paths
```

Add scripts to `package.json`:

```json
"test": "vitest",
"test:run": "vitest run"
```

`vitest.config.mts` (in `practice/`)

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
```

`vitest.setup.ts` (in `practice/`)

```ts
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});
```

`src/lib/csv.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";

describe("toCsv", () => {
  it("writes a header and rows with a BOM", () => {
    expect(toCsv(["a", "b"], [[1, "x"]])).toBe("\uFEFFa,b\r\n1,x\r\n");
  });

  it("quotes cells that contain commas and doubles quotes", () => {
    const csv = toCsv(["note"], [['say "hi", ok']]);
    expect(csv).toContain('"say ""hi"", ok"');
  });

  it("protects against formula injection", () => {
    const csv = toCsv(["cell"], [["=1+1"], ["@SUM(A1)"]]);
    expect(csv).toContain("'=1+1");
    expect(csv).toContain("'@SUM(A1)");
  });

  it("writes null as an empty cell", () => {
    expect(toCsv(["a", "b"], [[null, "x"]])).toContain(",x");
  });
});
```

`src/lib/storage.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { sniffImageType } from "./storage";

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);

describe("sniffImageType", () => {
  it("recognises PNG, JPEG and WebP by their first bytes", () => {
    expect(sniffImageType(png)).toBe("image/png");
    expect(sniffImageType(jpeg)).toBe("image/jpeg");
    expect(sniffImageType(webp)).toBe("image/webp");
  });

  it("rejects text even if it were named .png", () => {
    const text = new TextEncoder().encode("hello world, not an image");
    expect(sniffImageType(text)).toBeNull();
  });

  it("rejects data that is too short", () => {
    expect(sniffImageType(new Uint8Array([0x89, 0x50]))).toBeNull();
  });
});
```

`src/lib/rate-limit.test.ts`

```ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { rateLimit } from "./rate-limit";

afterEach(() => {
  vi.useRealTimers();
});

describe("rateLimit", () => {
  it("allows requests up to the limit and then blocks", () => {
    const key = `test-${Math.random()}`;
    expect(rateLimit(key, 3, 1000).ok).toBe(true);
    expect(rateLimit(key, 3, 1000).ok).toBe(true);
    expect(rateLimit(key, 3, 1000).ok).toBe(true);
    expect(rateLimit(key, 3, 1000).ok).toBe(false);
  });

  it("allows requests again after the window", () => {
    vi.useFakeTimers();
    const key = `test-${Math.random()}`;
    expect(rateLimit(key, 1, 1000).ok).toBe(true);
    expect(rateLimit(key, 1, 1000).ok).toBe(false);

    vi.advanceTimersByTime(1001);
    expect(rateLimit(key, 1, 1000).ok).toBe(true);
  });
});
```

`src/lib/schemas/auth.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { loginSchema, signupSchema } from "./auth";

describe("signupSchema", () => {
  it("trims and lowercases the email", () => {
    const result = signupSchema.parse({
      name: "Ali",
      email: "  Ali@Mail.COM ",
      password: "12345678",
    });
    expect(result.email).toBe("ali@mail.com");
  });

  it("rejects short passwords", () => {
    const result = signupSchema.safeParse({
      name: "Ali",
      email: "ali@mail.com",
      password: "short",
    });
    expect(result.success).toBe(false);
  });

  it("rejects passwords longer than 72 characters", () => {
    const result = signupSchema.safeParse({
      name: "Ali",
      email: "ali@mail.com",
      password: "a".repeat(73),
    });
    expect(result.success).toBe(false);
  });

  it("rejects an invalid email", () => {
    const result = signupSchema.safeParse({
      name: "Ali",
      email: "not-an-email",
      password: "12345678",
    });
    expect(result.success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("only needs a non-empty password", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });
});
```

`src/components/module-02/LikeButton.test.tsx`

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import LikeButton from "./LikeButton";

describe("LikeButton", () => {
  it("counts clicks", async () => {
    const user = userEvent.setup();
    render(<LikeButton />);

    const button = screen.getByRole("button", { name: /like/i });
    expect(button).toHaveTextContent("Like (0)");

    await user.click(button);
    await user.click(button);
    expect(button).toHaveTextContent("Like (2)");
  });
});
```

Run them:

```bash
npm run test:run
```

All tests should pass. Then **break one on purpose** (change `"'"` in `csv.ts` to `"\""`), see the failing test and the message, and put it back. Use `npm test` for watch mode while you work.

---

## 11. Build: Playwright and E2E tests

```bash
npm install -D @playwright/test
npx playwright install chromium
```

Add scripts to `package.json`:

```json
"test:e2e": "playwright test"
```

`playwright.config.ts` (in `practice/`)

```ts
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
```

`e2e/public.spec.ts`

```ts
import { expect, test } from "@playwright/test";

test("module 1 pages navigate with the link", async ({ page }) => {
  await page.goto("/module-01");
  await expect(
    page.getByRole("heading", { name: "Module 1: Hello, Next.js" })
  ).toBeVisible();

  await page.getByRole("link", { name: "Go to About" }).click();
  await expect(page).toHaveURL(/\/module-01\/about$/);
  await expect(page.getByRole("heading", { name: "About page" })).toBeVisible();
});

test("an unknown book shows the not found page", async ({ page }) => {
  await page.goto("/module-02/books/999");
  await expect(page.getByRole("heading", { name: "Book not found" })).toBeVisible();
});
```

`e2e/auth.spec.ts`

```ts
import { expect, test } from "@playwright/test";

test("sign up, add a note, log out, and protected pages redirect", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;

  await page.goto("/module-08/signup");
  await page.getByLabel("Name").fill("E2E User");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("correct-horse-battery");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/module-08\/dashboard/);

  await page.getByPlaceholder("New note").fill("My first e2e note");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByText("My first e2e note")).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/module-08\/login/);

  await page.goto("/module-08/dashboard");
  await expect(page).toHaveURL(/\/module-08\/login/);
});

test("a wrong password shows the generic error", async ({ page }) => {
  await page.goto("/module-08/login");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page.getByText("Invalid email or password")).toBeVisible();
});
```

Run:

```bash
npm run test:e2e
```

Playwright starts (or reuses) your dev server. The signup test **creates a user** in your development database each time. Delete the `e2e-...@example.com` users in Prisma Studio now and then.

To see the browser while the test runs: `npx playwright test --headed`. To debug: `npx playwright test --ui`.

---

## 12. Build: errors, logging, instrumentation

`src/lib/logger.ts`

```ts
type Level = "info" | "warn" | "error";

function write(level: Level, message: string, data: Record<string, unknown> = {}) {
  const line = JSON.stringify({
    level,
    message,
    time: new Date().toISOString(),
    ...data,
  });

  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

function describeError(error: unknown) {
  if (error instanceof Error) {
    return { name: error.name, message: error.message, stack: error.stack };
  }
  return { message: String(error) };
}

export const logger = {
  info: (message: string, data?: Record<string, unknown>) => write("info", message, data),
  warn: (message: string, data?: Record<string, unknown>) => write("warn", message, data),
  error: (message: string, error?: unknown, data?: Record<string, unknown>) =>
    write("error", message, { error: describeError(error), ...data }),
};
```

`src/lib/api.ts`

```ts
import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";

export function serverError(error: unknown, where: string) {
  logger.error(`Unhandled error in ${where}`, error);
  return NextResponse.json({ message: "Something went wrong" }, { status: 500 });
}
```

Use it in any Route Handler:

```ts
export async function GET() {
  try {
    // ... your code
  } catch (error) {
    return serverError(error, "GET /api/module-06/books");
  }
}
```

`src/instrumentation.ts`

```ts
export async function onRequestError(
  error: unknown,
  request: { path: string; method: string },
  context: { routerKind: string; routePath: string; routeType: string }
) {
  const { logger } = await import("@/lib/logger");

  logger.error("Unhandled request error", error, {
    path: request.path,
    method: request.method,
    routePath: context.routePath,
    routeType: context.routeType,
  });
}
```

`src/app/global-error.tsx`

```tsx
"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body>
        <main style={{ maxWidth: 480, margin: "4rem auto", padding: "1rem", fontFamily: "sans-serif" }}>
          <h1>Something went wrong</h1>
          {error.digest && <p>Error ID: {error.digest}</p>}
          <button onClick={reset}>Try again</button>
        </main>
      </body>
    </html>
  );
}
```

Try the logger: add a throw to an API route for a moment, call it, and look at the JSON line in your terminal. Then remove the throw.

`global-error.tsx` replaces the **root layout** when it is shown, so it cannot rely on your CSS or components. That is why it uses plain inline styles.

---

## 13. Build: security headers

`next.config.ts` (merge this with anything you already have, such as `images`)

```ts
import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
```

Restart the dev server and check:

```bash
curl -I http://localhost:3000/module-01
```

You should see the headers in the answer. (Browsers ignore `Strict-Transport-Security` on plain `http://localhost`, and use it only on HTTPS. That is expected.)

---

## 14. Build: performance exercise

1. Run a production build and start it:

```bash
npm run build
npm start
```

2. Open `http://localhost:3000/module-09/stats` (log in as admin) in a **private window**. Open DevTools, **Lighthouse**, choose **Desktop**, and click **Analyze**. Write down the scores and the three biggest suggestions in your notes.
3. Read the route list printed by `next build`. Find your biggest page. Write down which routes are static (`○`) and dynamic (`ƒ`).
4. **Find an N+1 problem on purpose.** In a scratch file, write the "bad" loop from section 6 against your Prisma library data, count the queries by logging with a Prisma query log (or just time both versions with `console.time`), then use `include`. Write the time difference in your notes.
5. Add a `select` to one query that loads whole rows but only uses two fields.
6. Find one query in your code that could use `Promise.all` and make the change.

Stop the production server with `Ctrl+C` when you are done.

---

## 15. Build: CI workflow

Create `.github/workflows/ci.yml` at the **repository root** (`nextjs-fullstack/.github/workflows/ci.yml`):

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:

jobs:
  check:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: practice
    env:
      DATABASE_URL: postgresql://user:pass@localhost:5432/db
      DATABASE_URL_UNPOOLED: postgresql://user:pass@localhost:5432/db
      SESSION_SECRET: ci-only-secret-not-used-anywhere-else
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
          cache-dependency-path: practice/package-lock.json
      - run: npm ci
      - run: npm run lint
      - run: npx tsc --noEmit
      - run: npm run test:run
```

The fake database URLs only exist so `prisma generate` (run by `postinstall`) can read the config. Nothing connects to a database in these steps.

If `npm run lint` is missing in your `package.json`, add `"lint": "eslint"` to `scripts` (check what `create-next-app` generated for you).

Commit and push on a branch, open a **pull request** on GitHub, and watch the **Checks** tab. A green check means the pipeline passed. Break a test on the branch and watch it fail, then fix it.

---

## 16. Build: deploy the practice app

### Step 1: prepare

In `practice/package.json`, add this script:

```json
"vercel-build": "prisma generate && prisma migrate deploy && next build"
```

Before pushing, check locally:

```bash
npm run build
npx tsc --noEmit
npm run test:run
```

If Vercel says `prisma: command not found`, move `prisma` from `devDependencies` to `dependencies` in `package.json`.

Add a `README.md` section listing the environment variables (names only), and make sure `.env.example` is up to date.

### Step 2: separate databases

- **Neon:** in the dashboard create a **new branch** named `production` (or a new project). Copy its **pooled** and **direct** connection strings. Keep your current database for development and Preview.
- **Atlas:** create a new database user for production, and in **Network Access** add `0.0.0.0/0`. Use a database name like `library_prod` in the URI.

### Step 3: push

```bash
git add .
git commit -m "module 10: tests, ci, security headers, logging"
git push origin main
```

### Step 4: create the Vercel project

1. Create an account at vercel.com (the free Hobby plan is enough) and sign in with GitHub.
2. **Add New, Project**, then import your GitHub repo.
3. **Root Directory:** click Edit and choose `practice`.
4. **Framework Preset:** Next.js (auto).
5. **Build Command:** turn on Override and enter `npm run vercel-build`.
6. **Environment Variables:** add every variable from the table below. Set the scope for each one.
7. Click **Deploy** and watch the build log.

| Variable | Production | Preview |
|---|---|---|
| `DATABASE_URL` | production pooled URL | development pooled URL |
| `DATABASE_URL_UNPOOLED` | production direct URL | development direct URL |
| `MONGODB_URI` | production Atlas URI | development Atlas URI |
| `SESSION_SECRET` | **new** secret (`openssl rand -base64 32`) | another new secret |
| `APP_URL` | `https://YOUR-APP.vercel.app` (add after the first deploy) | leave empty |
| `EMAIL_FROM` | `onboarding@resend.dev` (or your domain) | same |
| `RESEND_API_KEY` | your key | your key |
| `BLOB_READ_WRITE_TOKEN` | added by the Blob store | added by the Blob store |
| `NEXT_PUBLIC_APP_NAME` | `Practice App` | `Practice App (preview)` |

Use a **different** `SESSION_SECRET` in each environment, so a token from one cannot be used in another.

### Step 5: Blob store

In the project, open **Storage**, create a **Blob** store, choose **Public**, and connect it to the project. Redeploy. The avatar upload now uses Blob (because `BLOB_READ_WRITE_TOKEN` exists).

### Step 6: after the first deploy

1. Copy the production URL and set `APP_URL` to it. **Redeploy** (Deployments, the three dots, Redeploy).
2. Open the site and click through: `/module-01`, `/module-08/signup`, create an account, add a note, upload an avatar, request a password reset.
3. Make your production account an admin. Run Prisma Studio against the production database from your computer, without changing your `.env.local`:

```bash
DATABASE_URL_UNPOOLED="PASTE-THE-PRODUCTION-DIRECT-URL" npx prisma studio
```

Change your user's `role` to `ADMIN`, then close Studio. (The environment variable on the command line wins over the value from `.env.local`.) Be careful, because you are editing live data.

4. Open `/module-09/stats` as admin.

---

## 17. After deployment

- **Logs:** Vercel, your project, **Logs** (Runtime Logs). Find the JSON lines your logger writes. Search for the `digest` shown on an error page.
- **Preview deployments:** make a branch, push a change, and open the pull request. Vercel comments with a preview URL. It uses the **Preview** variables, so check that they point to your **development** databases.
- **Rollback:** in **Deployments**, open an older deployment and choose to promote it to production.
- **Function region:** in Project Settings, **Functions**, choose a region close to your Neon region.
- **Custom domain:** Settings, **Domains**. Add your domain and follow the DNS instructions (an `A` record or a `CNAME`). HTTPS is automatic.
- **Cron jobs:** a `vercel.json` with `crons` can call one of your routes on a schedule (for example to delete expired reset tokens). Protect that route with a secret.
- **Updating the database:** change `schema.prisma`, run `npx prisma migrate dev --name something` locally, **commit the new migration folder**, push. The build runs `migrate deploy` and applies it to production.

---

## 18. Line-by-line explanation

### `vitest.config.mts`

- `.mts`: a TypeScript module file, so imports work in every setup.
- `tsconfigPaths()`: makes the `@/` alias work in tests.
- `react()`: lets Vitest understand JSX.
- `environment: "jsdom"`: a fake browser for component tests.
- `include`: only `src/**/*.test.*` files. The `e2e/` folder is left to Playwright.

### Tests

- `it("...", () => {...})`: one test. The name should say what the code **should** do.
- `expect(x).toBe(y)`: strict equality. `toContain` checks that a string includes a part.
- `safeParse(...).success`: checks if validation passed, without throwing.
- `vi.useFakeTimers()` and `advanceTimersByTime(...)`: control time, so we do not wait for 1 real second.
- `afterEach(() => vi.useRealTimers())`: undo changes after each test, so tests do not affect each other.
- `screen.getByRole("button", { name: /like/i })`: find the button as a user or screen reader would.
- `userEvent.setup()` and `await user.click(...)`: a realistic click.

### Playwright

- `page.goto("/module-01")`: uses `baseURL`.
- `getByLabel("Email")`: finds the input through its `<label>`. It works because we wrote real labels in Module 8.
- `expect(...).toBeVisible()`: waits (a few seconds) until true. No manual sleeps needed.
- `toHaveURL(/regex/)`: checks the address after redirects.
- `Date.now()` in the email: a unique account each run.
- `webServer`: starts the app. `reuseExistingServer: true` uses your running dev server.

### `logger.ts`

- One JSON object per line with `level`, `message`, `time` and any extra data.
- `describeError`: turns an `Error` into a plain object (errors do not convert to JSON by themselves).
- `...data`: adds extra fields like `path` or `userId` (never secrets).

### `instrumentation.ts`

- `onRequestError`: Next.js calls it for unhandled server errors in pages, routes and actions.
- `await import(...)`: loads the logger only when needed.
- `context.routePath` and `routeType`: which route failed.

### `global-error.tsx`

- Own `<html>` and `<body>`, because it replaces the root layout.
- `error.digest`: an ID that matches the entry in the server logs.
- Plain inline `style`: no dependency on Tailwind or layouts that may have crashed.

### `next.config.ts` headers

- `source: "/:path*"`: applies to every path.
- `headers()` is `async` and returns a list of rules.

### CI

- `working-directory: practice`: all `run` commands start there.
- `npm ci`: installs exactly what `package-lock.json` says (faster and stricter than `npm install`).
- `cache: npm`: reuses downloaded packages between runs.
- `npx tsc --noEmit`: type checks without writing files.

### `vercel-build`

- `prisma generate`: builds the typed client.
- `prisma migrate deploy`: applies committed migrations only. It never creates a migration and never resets data.
- `next build`: builds the app.
- `&&` means "run the next command only if the previous one succeeded". A failed migration stops the deploy, so you never ship code that expects tables that are not there.

---

## 19. Other ways

**Jest instead of Vitest:** works with Next.js through `next/jest`. Vitest is faster and simpler to set up with TypeScript and ESM, so it is recommended here.

**Cypress instead of Playwright:** a popular E2E tool with a nice visual runner. Playwright is faster, runs several browsers and has better parallel support.

**Mock Service Worker (MSW)** to fake API responses in component tests, when a client component fetches data (like `NotesFeed`).

**Test the database for real:** run integration tests against a **temporary Neon branch** (create a branch, migrate, test, delete) or a local PostgreSQL in Docker. Slower, but it checks your real queries.

**Calling a Route Handler in a test:**

```ts
import { GET } from "./route";
const response = await GET(new Request("http://localhost/api/x?q=a"));
expect(response.status).toBe(200);
```

This works for handlers that do not need cookies or a database (or when you mock them).

**Error monitoring:** Sentry has a Next.js SDK. It catches errors in the browser and the server, groups them, and alerts you.

**Pino instead of our logger:** a fast logging library with levels, redaction and pretty printing in development.

**Other hosts:** Docker on a VPS (Hetzner, DigitalOcean), Railway, Render, Fly.io, AWS Amplify, Cloudflare. Next.js can run as a Node server with `next start` or as a Docker image. You then manage the server, HTTPS, restarts and scaling yourself.

**Preview databases with Neon branches:** each pull request gets its own database branch automatically (Neon has a Vercel integration), so previews never touch your real data.

**Vercel Analytics and Speed Insights:** one component each, for real-user performance data.

---

## 20. Capstone projects

Capstones are what recruiters look at. Build them in `projects/<name>/` (each one its own Next.js app with its own `package.json`, `.env.local`, and Vercel project with **Root Directory** set to `projects/<name>`). You can also move one into its own repo later, so it appears directly on your GitHub profile.

Create one like this, from the repo root:

```bash
cd projects
mkdir library-admin
cd library-admin
npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm
```

### Definition of done (applies to every capstone)

- [ ] Real **authentication** and **authorization** (roles, ownership), with checks in a DAL, actions and APIs
- [ ] **Input validation** with Zod on the server for every write
- [ ] A real database (PostgreSQL with Prisma **or** MongoDB with Mongoose), with indexes where you search
- [ ] **Loading, error and not-found** states
- [ ] **Responsive** layout, labels on every input, `alt` text on images, keyboard-friendly
- [ ] **Metadata** (titles, descriptions), `sitemap.ts` and `robots.ts` for public pages
- [ ] **Tests:** unit tests for logic and 2 or more E2E flows
- [ ] **CI** running lint, type check and tests
- [ ] No secrets in Git. `.env.example` is complete.
- [ ] **Deployed** on Vercel, with a working live URL
- [ ] A **README** with screenshots, the live link, features, tech stack, how to run it, and the environment variable names

### Project A: Library Admin (PostgreSQL + Prisma)

- Roles: `ADMIN`, `LIBRARIAN`, `MEMBER`. Use **Better Auth** here (Part B of Module 8), starting from a fresh database.
- Books, authors, members, loans (from Module 7). Borrow and return in transactions. Due dates and **overdue** list.
- Search, filters and pagination. Cover image upload.
- Overdue reminder emails (Resend) and a CSV export of loans.
- Dashboard with charts: loans per week, most borrowed books.

### Project B: E-commerce Store (PostgreSQL + Prisma)

- Categories, products with images, stock, search, filters, sorting, pagination.
- Cart (in a cookie for guests, merged into the database on login), checkout that creates an order **in a transaction** and reduces stock.
- Order history for customers. Admin area for product and order management with image upload.
- Order confirmation email.
- Stretch: payments with Stripe in test mode (not covered in this course, read the Stripe docs).

### Project C: Blog and CMS (MongoDB + Mongoose)

- Posts with draft and published status, tags, authors, markdown content rendered safely (for example `react-markdown`).
- Public pages that are **static or revalidated** and have good SEO: metadata, Open Graph, `sitemap.ts`, `robots.ts`.
- Comments with moderation, search, pagination, RSS feed (a Route Handler).
- Admin editor with preview and cover image upload.

### Project D: Team Tasks SaaS (PostgreSQL + Prisma)

- Organizations, invites by email, roles (`OWNER`, `ADMIN`, `MEMBER`).
- Projects, tasks, assignees, comments, a board view, filters.
- An **audit log** of important actions, usage limits per organization, rate limiting with a shared store.
- Stretch: real-time updates (read about Server-Sent Events or a hosted realtime service).

### Project E: Your own idea

Pick something you would really use. It must meet the definition of done and use at least one thing from each of Modules 5 to 9.

**Required:** build **at least two** capstones, **one with MongoDB and one with PostgreSQL**. A good order is C (MongoDB, mostly public pages) and then A or B (PostgreSQL, heavier on rules).

### README template

```md
# Project name

One sentence: what it is and who it is for.

**Live demo:** https://your-app.vercel.app
**Test login:** demo@example.com / (password) (or say "sign up to try it")

![Screenshot](docs/screenshot.png)

## Features
- ...

## Tech stack
Next.js 16, TypeScript, Tailwind, PostgreSQL (Neon), Prisma, Zod, Vitest, Playwright

## Getting started
1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in
3. `npx prisma migrate dev`
4. `npm run dev`

## Environment variables
| Name | What it is |
|---|---|

## Decisions and trade-offs
Short notes: why this database, how auth works, what you would improve next.
```

The "Decisions and trade-offs" part shows recruiters how you think.

### Presenting your work

- Pin your best 4 to 6 repos on your GitHub profile. Add a clear description, the live link, and topics (`nextjs`, `typescript`, `prisma`, `mongodb`).
- Keep the commit history readable (small commits with clear messages, like you did in this course).
- CV bullets with results: "Built a full-stack library system with Next.js 16, PostgreSQL and Prisma: role-based access, transactional borrowing, CSV export, and 30+ automated tests, deployed on Vercel."

---

## 21. Common errors

- **Vitest: "Cannot find module '@/...'":** `vite-tsconfig-paths` is not installed or not in the plugin list.
- **Vitest: "document is not defined":** the environment is not `jsdom`, or you are testing a file with no browser setup.
- **Vitest: "Objects are not valid as a React child" or async component errors:** you tried to render an `async` server component. Test it with Playwright.
- **Component test finds two elements:** a previous test was not cleaned up. Check `cleanup` in `vitest.setup.ts`.
- **Playwright: browsers not installed:** run `npx playwright install chromium`.
- **Playwright: timeout waiting for the server:** the dev server failed to start (check the terminal), or port 3000 is used by another app.
- **Playwright signup test fails with "email already exists":** the email was not unique. Check `Date.now()`.
- **CI: `prisma generate` fails to read the config:** the fake `DATABASE_URL_UNPOOLED` env variable is missing in the workflow.
- **CI: `npm ci` fails:** `package-lock.json` is not committed, or the `cache-dependency-path` is wrong.
- **Vercel: "No Next.js version detected":** the Root Directory is not set to `practice`.
- **Vercel: `prisma: command not found`:** move `prisma` to `dependencies`.
- **Vercel: build says an env variable is missing:** it is only in `.env.local`. Add it in the Vercel dashboard, for the right scope, and redeploy.
- **Vercel: `P1001` or connection errors from `migrate deploy`:** `DATABASE_URL_UNPOOLED` is missing, wrong, or the Neon branch is asleep. Try the redeploy.
- **Vercel: "Prisma Client is outdated":** `prisma generate` did not run in the build. Use the `vercel-build` script.
- **Production: login works but you are logged out on every request:** `SESSION_SECRET` differs between instances or is missing, or the cookie `secure` flag is on and you opened `http://`. Use the HTTPS URL.
- **Production: Atlas connection fails:** Network Access does not allow `0.0.0.0/0`, or the password has special characters that were not URL-encoded.
- **Production: avatar upload fails:** `BLOB_READ_WRITE_TOKEN` is missing (production refuses to write to disk), or the store is not public.
- **Production: reset email not received:** with `onboarding@resend.dev`, only your own Resend account email can receive. Verify a domain.
- **Reset links point to localhost:** `APP_URL` is not set to the production URL.
- **A change to a `NEXT_PUBLIC_` variable has no effect:** it is baked in at build time. Redeploy.
- **Images from Blob do not load with `next/image`:** add the Blob host to `images.remotePatterns` in `next.config.ts` (or keep using `<img>`).

---

## 22. Self-check questions and answers

1. Why can we not unit test an async server component with Vitest? **React test tools do not support async server components yet. Use E2E tests for them.**
2. How do Testing Library queries differ from CSS selectors? **They find elements the way a user does (by role, label and text), so tests break less often and encourage accessible markup.**
3. What does `prisma migrate deploy` do, and how is it different from `migrate dev`? **`deploy` applies existing migrations in production. `dev` creates migrations and can reset a development database.**
4. Why use separate databases for Production and Preview? **Every build runs `migrate deploy`, so a preview branch could change your production data.**
5. Why do we never run our seed script on production? **It deletes all data first.**
6. What is a `digest` on an error page? **An ID of the error that links the user's report to the detailed server log entry.**
7. Why log JSON instead of plain text? **Log tools can search and filter structured fields.**
8. What is the N+1 problem and its fix? **One query for a list plus one query per item. Fix it with `include`/joins or by fetching all related rows in one query.**
9. Why must `NEXT_PUBLIC_` variables never hold secrets? **They are copied into the JavaScript sent to every browser.**
10. Why does a serverless host change how we write database code? **Instances are short-lived and many, so we cache connections, use pooled URLs, and cannot rely on local files.**
11. What does CI give you? **Automatic checks on every push and pull request, before code is merged.**
12. Name three things every capstone needs before it is "done". **Any three from the definition of done, such as authorization checks, validation, tests, a deployed live URL, a README.**

---

## 23. Where to go next

You now know the full Next.js stack for real apps. Ideas for what to learn after your capstones:

- **Payments:** Stripe Checkout and webhooks (Route Handlers).
- **Real time:** Server-Sent Events, WebSockets through a hosted service, or polling with TanStack Query.
- **Background jobs and queues:** Vercel Cron, Inngest, Trigger.dev.
- **Observability:** Sentry, log search, uptime checks.
- **Internationalization (i18n)** and accessibility audits.
- **Caching in depth:** Cache Components (`use cache`), `revalidateTag`.
- **tRPC or typed API clients,** and OpenAPI docs for public APIs.
- **Monorepos** with Turborepo, and shared packages.
- **Docker and self-hosting** `next start` on a VPS.
- **AI features:** streaming responses, the Anthropic API, and tool calling.

---

## 24. Progress tracker

**All 10 modules:**

- Module 1: setup, Git, folder routes, layouts, `<Link>`
- Module 2: dynamic routes, loading/error/not-found, server vs client components
- Module 3: server fetching, Server Actions, server-side validation
- Module 4: rendering and caching, streaming, Tailwind, UI kit, fonts, images, metadata
- Module 5: client forms, Zod, Route Handlers, cookies, env vars, CORS
- Module 6: MongoDB with Mongoose in Next.js
- Module 7: PostgreSQL on Neon with Prisma 7
- Module 8: authentication, authorization, DAL, `proxy.ts`, Better Auth
- Module 9: uploads, email, password reset, charts, CSV, cursor pagination, TanStack Query
- Module 10: testing, CI, logging, security headers, performance, deployment, capstones

**Next, for you:** build the capstones, deploy them, and keep your notes and README files up to date.

---

## 25. Checklist and Git

- [ ] Vitest tests pass (`npm run test:run`), and you saw one fail on purpose
- [ ] Playwright tests pass (`npm run test:e2e`)
- [ ] `global-error.tsx`, `instrumentation.ts`, `logger.ts` and `api.ts` are in place
- [ ] Security headers show up in `curl -I`
- [ ] You ran a Lighthouse test, noted the results, and fixed at least one thing
- [ ] The CI workflow ran green on a pull request
- [ ] The practice app is live on Vercel, and you tested signup, notes, upload and reset on the live URL
- [ ] Production and Preview use **different** databases and secrets
- [ ] You started your first capstone in `projects/` and wrote its README skeleton
- [ ] Errors and fixes written at the bottom of this file

```bash
cd "/Users/alomgir/Desktop/Claude Learning/nextjs-fullstack"
git status
git add .
git commit -m "module 10: tests, ci, logging, security headers, deployment"
git tag module-10-done
git push origin main --tags
```

Check `git status` first:

- `.env.local` and any production URLs with passwords must **not** appear.
- `practice/.vercel/` (created by the Vercel CLI, if you use it) must not be committed. Add `.vercel` to `.gitignore`.
- `playwright-report/`, `test-results/` and `practice/public/uploads/` must not be committed. Add `playwright-report` and `test-results` to `.gitignore`.

### My own notes (errors I hit and how I fixed them)

- 

**Congratulations. You finished the course.** Now build, deploy and show your work.