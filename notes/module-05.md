# Module 5: Client Forms, Zod Validation and Route Handlers

**Save this file as:** `notes/module-05.md`
**Your practice code goes in:** `practice/src/app/module-05/` and `practice/src/app/api/module-05/`
**Shared code goes in:** `practice/src/data/`, `practice/src/lib/schemas/` and `practice/src/components/module-05/`

**Before you start:** finish Module 4. You need server vs client components, `await params`, and Server Actions from Module 3.

**Versions used:** Next.js 16 and Zod 4. Zod 4 changed some names. We use the new ones: `z.email()`, `{ error: "..." }` for messages and `z.flattenError()`.

**What you will learn:** client forms with state, validating with Zod (the same schema in the browser and on the server), Route Handlers (`route.ts`) for `GET`, `POST`, `PATCH` and `DELETE`, `Request` and `NextResponse`, status codes, query strings, dynamic API routes, headers, cookies, environment variables, CORS, and when to choose a Route Handler or a Server Action.

**What you will build:** a small tasks API with a form that talks to it, a hello endpoint (headers, query, env, CORS), a cookie visit counter, and a Contacts API mini project.

## Contents

1. Client forms with state
2. Zod validation
3. Route Handlers
4. Request, NextResponse and status codes
5. Query strings, dynamic routes, headers and cookies
6. Environment variables
7. CORS
8. Route Handler or Server Action?
9. In Express, you would...
10. Build: setup (install, env files, folders)
11. Build: the schema and the data store
12. Build: the tasks API
13. Build: the form and the page
14. Build: hello, cookies and CORS
15. Test the API with curl
16. Line-by-line explanation
17. Other ways
18. Challenges and mini project
19. Common errors
20. Self-check questions and answers
21. Progress tracker
22. Checklist and Git

---

## 1. Client forms with state

In Module 3 the form called a Server Action. Another way is a **client form**: it keeps the field values in `useState`, checks them in the browser, and sends them with `fetch` to a Route Handler.

Why learn it? Many projects have an API that other apps (a mobile app, other services) also use. The form calls that same API.

The steps in `handleSubmit`:

1. `e.preventDefault()` so the browser does not reload the page
2. validate the values
3. `fetch` the API
4. show errors or refresh the page

---

## 2. Zod validation

Zod describes the shape of valid data once. You then check data against it.

```ts
import { z } from "zod";

const schema = z.object({
  title: z.string().trim().min(3, { error: "Too short" }),
});

const result = schema.safeParse({ title: "ab" });
```

- `safeParse` never throws. It returns `{ success: true, data }` or `{ success: false, error }`.
- `z.flattenError(result.error).fieldErrors` gives messages per field, like `{ title: ["Too short"] }`.
- `z.infer<typeof schema>` gives you the TypeScript type for free.
- Put the schema in one file and import it in the **browser** form (fast feedback) and in the **server** handler (the check that actually protects you).

Never skip the server check. Anyone can call your API without your form.

---

## 3. Route Handlers

A Route Handler is a file named **`route.ts`** inside a folder. The folder is the URL. You export one function per HTTP method.

```ts
// src/app/api/module-05/hello/route.ts  ->  /api/module-05/hello
export async function GET() {
  return Response.json({ ok: true });
}
```

- Methods you can export: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD`, `OPTIONS`.
- If someone calls a method you did not export, Next.js answers `405 Method Not Allowed`.
- A `route.ts` and a `page.tsx` cannot be in the same folder, because both want that URL.
- Putting API routes under `app/api/...` is a habit, not a rule.
- `GET` handlers are not cached by default in Next.js 16.

---

## 4. Request, NextResponse and status codes

- The input is a standard web **`Request`**. The output is a standard web **`Response`**. `NextResponse` is Next.js's version with extras.
- Read a JSON body with `await request.json()`.
- Send JSON with `NextResponse.json(data, { status: 201 })`.

Status codes to know:

| Code | Meaning | Use for |
|---|---|---|
| 200 | OK | a successful read or update |
| 201 | Created | a successful create |
| 204 | No Content | a successful delete (no body) |
| 400 | Bad Request | invalid input |
| 401 | Unauthorized | not logged in |
| 403 | Forbidden | logged in but not allowed |
| 404 | Not Found | the thing does not exist |
| 500 | Server Error | your code crashed |

---

## 5. Query strings, dynamic routes, headers and cookies

- **Query string** (`?q=milk`): `new URL(request.url).searchParams.get("q")`, or `request.nextUrl.searchParams` when the parameter is a `NextRequest`.
- **Dynamic API route:** `api/.../tasks/[id]/route.ts`. The second argument has `params`, which is a **Promise**, so `await params`.
- **Request headers:** `request.headers.get("user-agent")`.
- **Response headers:** `NextResponse.json(data, { headers: { "X-Test": "1" } })`.
- **Cookies:** `import { cookies } from "next/headers"`, then `const store = await cookies()`. Read with `store.get("name")?.value`. Set with `store.set("name", "value", options)`.

Cookie options that matter: `httpOnly: true` (JavaScript in the browser cannot read it, which protects it from theft), `secure: true` in production (HTTPS only), `sameSite: "lax"`, `maxAge` in seconds, `path: "/"`.

---

## 6. Environment variables

Secrets and settings live in a `.env.local` file in `practice/`. Next.js loads it for you.

```
GREETING=Hello from the server
NEXT_PUBLIC_APP_NAME=Practice App
```

- Read them with `process.env.GREETING`.
- A normal variable is available **only on the server**. The browser gets `undefined`. This keeps secrets safe.
- A variable that starts with **`NEXT_PUBLIC_`** is copied into the browser code. Never put a secret in one.
- Restart `npm run dev` after changing an env file.
- `.env.local` is in `.gitignore`. Commit a `.env.example` with the **names** and fake values instead, so other people know what to set.

---

## 7. CORS

Browsers block a web page on one site (origin) from calling an API on another site, unless the API allows it with headers. This is called CORS.

- **Same site** (your page and your API in the same Next.js app): no CORS needed.
- **Other site** (for example a separate React app on `localhost:5173`): your API must send `Access-Control-Allow-Origin`.
- Before certain requests, the browser sends a **preflight** `OPTIONS` request. You must answer it.
- `*` means "any site". Use it only for public data. For a private API, put the exact origin.
- `curl` and server code ignore CORS. Only browsers enforce it.

---

## 8. Route Handler or Server Action?

| | Server Action | Route Handler |
|---|---|---|
| Called by | your own forms and buttons | anything with HTTP (your client code, a mobile app, other services, webhooks) |
| Has a URL | no (not meant to be called directly) | yes |
| Good for | forms and mutations in your own pages | a public or shared API, webhooks, file downloads |
| Returns | data or state for your component | any `Response` |

Rule of thumb: **your own UI changing data → Server Action. Anything else needs to call you → Route Handler.**

Also: a server component should **not** `fetch` your own Route Handler. It can import the data function directly, which is faster. That is what our page does.

---

## 9. In Express, you would...

```js
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
require("dotenv").config();

const app = express();
app.use(express.json());
app.use(cors());
app.use(cookieParser());

const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) return res.status(400).json({ errors: result.error.issues });
  req.body = result.data;
  next();
};

app.get("/tasks", (req, res) => res.json(tasks));
app.post("/tasks", validate(taskSchema), (req, res) => {
  res.status(201).json(addTask(req.body));
});
app.get("/tasks/:id", (req, res) => {
  const task = getTask(req.params.id);
  if (!task) return res.status(404).json({ message: "Not found" });
  res.json(task);
});

app.use((err, req, res, next) => res.status(500).json({ message: err.message }));
app.listen(3000);
```

- **Routes:** Express lists them in code with `app.get(...)`. Next.js uses the folder for the URL and the **exported function name** for the method.
- **`req` and `res`:** Express has its own objects (`req.body`, `res.json`). Next.js uses the standard web `Request` and `Response`, the same ones browsers and `fetch` use.
- **Body parsing:** Express needs `express.json()`. Next.js has nothing to set up. You call `await request.json()`.
- **Params and query:** Express has `req.params` and `req.query`. Next.js gives `await params` and `searchParams`.
- **Middleware chain:** Express uses `app.use(...)` and `next()`. A Route Handler has no chain. You call helper functions (like `taskSchema.safeParse`) inside the handler. Global rules go in `proxy.ts` (Module 8).
- **CORS, cookies, env:** Express needs the `cors`, `cookie-parser` and `dotenv` packages. Next.js has cookies and env built in, and you add CORS headers yourself (or in config).
- **Errors:** Express has one error-handling middleware. In Next.js you use `try/catch` in each handler, and uncaught errors become a 500.
- **Why they differ:** Next.js is built on web standards and files, so there is less to set up and nothing to wire together. Express gives you full control of the pipeline.
- **When each is better:** Express for a large standalone API with many middlewares and long-running work. Route Handlers when the API lives next to your pages and is small to medium.

---

## 10. Build: setup (install, env files, folders)

From `practice/`:

```bash
npm install zod
```

Create `practice/.env.local`:

```
GREETING=Hello from the server
NEXT_PUBLIC_APP_NAME=Practice App
```

Create `practice/.env.example` (this one **is** committed, with fake values):

```
GREETING=your greeting here
NEXT_PUBLIC_APP_NAME=your app name
```

Restart the dev server after creating `.env.local`.

Files for this module:

```
src/
├── data/tasks.ts
├── lib/schemas/task.ts
├── components/module-05/
│   ├── TaskForm.tsx
│   └── TaskItem.tsx
└── app/
    ├── module-05/tasks/page.tsx
    └── api/module-05/
        ├── hello/route.ts
        ├── visits/route.ts
        └── tasks/
            ├── route.ts
            └── [id]/route.ts
```

---

## 11. Build: the schema and the data store

`src/lib/schemas/task.ts`

```ts
import { z } from "zod";

export const taskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, { error: "Title must be at least 3 characters" })
    .max(100, { error: "Title must be 100 characters or less" }),
  priority: z.enum(["low", "medium", "high"], {
    error: "Choose low, medium or high",
  }),
});

export type TaskInput = z.infer<typeof taskSchema>;
```

`src/data/tasks.ts`

```ts
import type { TaskInput } from "@/lib/schemas/task";

export type Task = TaskInput & { id: string; done: boolean };

const globalForTasks = globalThis as unknown as { tasks?: Task[] };

const tasks: Task[] =
  globalForTasks.tasks ??
  (globalForTasks.tasks = [
    { id: "1", title: "Learn Route Handlers", priority: "high", done: false },
  ]);

export function getTasks(): Task[] {
  return tasks;
}

export function getTask(id: string): Task | undefined {
  return tasks.find((t) => t.id === id);
}

export function addTask(input: TaskInput): Task {
  const task: Task = { id: crypto.randomUUID(), done: false, ...input };
  tasks.push(task);
  return task;
}

export function toggleTask(id: string): Task | undefined {
  const task = getTask(id);
  if (task) task.done = !task.done;
  return task;
}

export function removeTask(id: string): boolean {
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return false;
  tasks.splice(index, 1);
  return true;
}
```

The array lives on `globalThis` so the page and the API routes share one list in dev mode. It resets when the server restarts. MongoDB replaces it in Module 6.

---

## 12. Build: the tasks API

`src/app/api/module-05/tasks/route.ts`

```ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { taskSchema } from "@/lib/schemas/task";
import { addTask, getTasks } from "@/data/tasks";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").toLowerCase();

  const tasks = getTasks().filter((t) => t.title.toLowerCase().includes(q));
  return NextResponse.json(tasks);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Body must be valid JSON" }, { status: 400 });
  }

  const result = taskSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json(
      {
        message: "Validation failed",
        errors: z.flattenError(result.error).fieldErrors,
      },
      { status: 400 }
    );
  }

  const task = addTask(result.data);
  return NextResponse.json(task, { status: 201 });
}
```

`src/app/api/module-05/tasks/[id]/route.ts`

```ts
import { NextResponse } from "next/server";
import { getTask, removeTask, toggleTask } from "@/data/tasks";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const task = getTask(id);
  if (!task) {
    return NextResponse.json({ message: "Task not found" }, { status: 404 });
  }
  return NextResponse.json(task);
}

export async function PATCH(_request: Request, { params }: Context) {
  const { id } = await params;
  const task = toggleTask(id);
  if (!task) {
    return NextResponse.json({ message: "Task not found" }, { status: 404 });
  }
  return NextResponse.json(task);
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;
  const removed = removeTask(id);
  if (!removed) {
    return NextResponse.json({ message: "Task not found" }, { status: 404 });
  }
  return new NextResponse(null, { status: 204 });
}
```

---

## 13. Build: the form and the page

`src/components/module-05/TaskForm.tsx`

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { taskSchema } from "@/lib/schemas/task";

type FieldErrors = Record<string, string[] | undefined>;

export default function TaskForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("medium");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setServerError("");

    const parsed = taskSchema.safeParse({ title, priority });
    if (!parsed.success) {
      setErrors(z.flattenError(parsed.error).fieldErrors);
      return;
    }
    setErrors({});

    setLoading(true);
    try {
      const res = await fetch("/api/module-05/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();

      if (!res.ok) {
        setErrors(data.errors ?? {});
        setServerError(data.message ?? "Something went wrong");
        return;
      }

      setTitle("");
      router.refresh();
    } catch {
      setServerError("Network error. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New task"
          className="w-full rounded border p-2"
        />
        {errors.title && <p className="text-sm text-red-600">{errors.title[0]}</p>}
      </div>

      <div>
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="rounded border p-2"
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
        {errors.priority && (
          <p className="text-sm text-red-600">{errors.priority[0]}</p>
        )}
      </div>

      {serverError && <p className="text-red-600">{serverError}</p>}

      <button
        disabled={loading}
        className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
      >
        {loading ? "Saving..." : "Add task"}
      </button>
    </form>
  );
}
```

`src/components/module-05/TaskItem.tsx`

```tsx
"use client";

import { useRouter } from "next/navigation";
import type { Task } from "@/data/tasks";

export default function TaskItem({ task }: { task: Task }) {
  const router = useRouter();

  async function toggle() {
    await fetch(`/api/module-05/tasks/${task.id}`, { method: "PATCH" });
    router.refresh();
  }

  async function remove() {
    await fetch(`/api/module-05/tasks/${task.id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <li className="flex items-center justify-between rounded border p-2">
      <span className={task.done ? "text-gray-400 line-through" : ""}>
        {task.title} <small className="text-gray-500">({task.priority})</small>
      </span>
      <span className="space-x-3">
        <button onClick={toggle} className="text-blue-600">
          {task.done ? "Undo" : "Done"}
        </button>
        <button onClick={remove} className="text-red-600">
          Delete
        </button>
      </span>
    </li>
  );
}
```

`src/app/module-05/tasks/page.tsx`

```tsx
import { getTasks } from "@/data/tasks";
import TaskForm from "@/components/module-05/TaskForm";
import TaskItem from "@/components/module-05/TaskItem";

export const dynamic = "force-dynamic";

export default function TasksPage() {
  const tasks = getTasks();

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <h1 className="text-3xl font-bold">
        Tasks ({process.env.NEXT_PUBLIC_APP_NAME})
      </h1>
      <TaskForm />
      <ul className="space-y-2">
        {tasks.map((task) => (
          <TaskItem key={task.id} task={task} />
        ))}
      </ul>
    </main>
  );
}
```

Visit `/module-05/tasks`. Try: submit with 1 letter (the browser check stops it), add a valid task, mark one done, delete one.

---

## 14. Build: hello, cookies and CORS

`src/app/api/module-05/hello/route.ts`

```ts
import { NextResponse, type NextRequest } from "next/server";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function GET(request: NextRequest) {
  const name = request.nextUrl.searchParams.get("name") ?? "stranger";
  const userAgent = request.headers.get("user-agent");
  const greeting = process.env.GREETING ?? "Hello";

  return NextResponse.json(
    { message: `${greeting}, ${name}!`, userAgent },
    { headers: corsHeaders }
  );
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}
```

`src/app/api/module-05/visits/route.ts`

```ts
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function GET() {
  const cookieStore = await cookies();
  const visits = Number(cookieStore.get("visits")?.value ?? "0") + 1;

  cookieStore.set("visits", String(visits), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
  });

  return NextResponse.json({ visits });
}
```

Open `/api/module-05/hello?name=MD` and `/api/module-05/visits` in the browser. Refresh `visits` and watch the number grow. Open DevTools, **Application**, **Cookies**, and find `visits`. It has the HttpOnly mark.

---

## 15. Test the API with curl

Open a second terminal tab while the dev server runs. Put URLs with `?` in quotes (your shell treats `?` specially).

```bash
curl "http://localhost:3000/api/module-05/hello?name=MD"

curl http://localhost:3000/api/module-05/tasks

curl -X POST http://localhost:3000/api/module-05/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"ab","priority":"low"}'

curl -X POST http://localhost:3000/api/module-05/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Write tests","priority":"high"}'

curl "http://localhost:3000/api/module-05/tasks?q=write"

curl -i http://localhost:3000/api/module-05/tasks/does-not-exist
```

Expected: the first POST returns a 400 with an `errors` object, the second returns 201 with the new task, and the last one returns 404. `-i` prints the status line and headers.

This proves the server check works with no browser and no form.

---

## 16. Line-by-line explanation

### `task.ts` (schema)

- `z.object({...})`: the shape of the whole input.
- `z.string().trim()`: it must be a string, and outer spaces are removed before the next checks.
- `.min(3, { error: "..." })`: at least 3 characters, with our message.
- `z.enum([...])`: only one of these exact values is valid.
- `z.infer<typeof taskSchema>`: builds the TypeScript type from the schema. Change the schema and the type changes too.

### `tasks.ts` (data)

- `TaskInput & { id; done }`: the input fields plus two more. `&` combines types.
- `globalThis as unknown as {...}`: a TypeScript trick to attach our array to the global object.
- `?? (globalForTasks.tasks = [...])`: use the saved array if it exists, otherwise create it and save it.
- `{ id: crypto.randomUUID(), done: false, ...input }`: builds the task, then spreads the input fields into it.

### `tasks/route.ts`

- `export async function GET(request: Request)`: the function name is the HTTP method.
- `new URL(request.url)`: parses the full URL so we can read `searchParams`.
- `searchParams.get("q") ?? ""`: the value, or an empty string if missing.
- `let body: unknown`: we do not trust the shape yet. `unknown` forces us to check it.
- `try { await request.json() } catch {...}`: `request.json()` throws on bad or empty JSON, and we answer 400 instead of crashing.
- `safeParse(body)`: checks the body against the schema.
- `z.flattenError(result.error).fieldErrors`: messages grouped by field.
- `NextResponse.json(task, { status: 201 })`: JSON with the 201 Created status.

### `tasks/[id]/route.ts`

- `type Context = { params: Promise<{ id: string }> }`: the second argument's type. `params` is a Promise in Next.js 16.
- `_request`: the underscore says "unused on purpose".
- `new NextResponse(null, { status: 204 })`: success with no body.

### `TaskForm.tsx`

- `"use client"`: it uses state and events.
- `useState` per field: a controlled input, like in React.
- `useRouter()` from `next/navigation`: gives `router.refresh()`.
- `e.preventDefault()`: stops the browser from reloading the page.
- `taskSchema.safeParse({ title, priority })`: the same schema the server uses, now for instant feedback.
- `setErrors(...fieldErrors)`: saves the messages so the JSX can show them.
- `JSON.stringify(parsed.data)`: `parsed.data` is the cleaned data (for example trimmed). We send that, not the raw state.
- `res.ok`: `true` for 200 to 299.
- `router.refresh()`: re-runs the server components, so the new task appears without a full reload.
- `try / catch / finally`: `catch` handles network failures and `finally` always turns the loading flag off.
- `errors.title && <p>...`: show the message only when it exists.

### `TaskItem.tsx`

- `import type { Task }`: type-only, so the server data file is **not** pulled into browser code.
- Each button calls `fetch` with a method, then refreshes.

### `tasks/page.tsx`

- It is a server component that reads the store **directly** with `getTasks()`. It does not fetch its own API.
- `process.env.NEXT_PUBLIC_APP_NAME`: works here and would work in client code too.

### `hello/route.ts`

- `NextRequest`: `Request` plus helpers like `nextUrl`.
- `request.headers.get(...)`: reads a request header.
- `OPTIONS`: answers the browser's CORS preflight with 204 and the allow headers.
- `process.env.GREETING`: a server-only variable. It works here because this runs on the server.

### `visits/route.ts`

- `await cookies()`: in Next.js 16 `cookies()` returns a Promise.
- `Number(... ?? "0") + 1`: cookie values are strings, so we convert.
- `httpOnly`, `secure`, `sameSite`, `maxAge`, `path`: the cookie settings from section 5.

---

## 17. Other ways

**The same form with a Server Action** (Module 3 style):

```tsx
"use client";
import { useActionState } from "react";
import { createTask } from "./actions";

const [state, formAction, isPending] = useActionState(createTask, { errors: {} });
```

It needs no `fetch`, no `preventDefault` and no `router.refresh()`. Shorter and a good choice when only your own page uses the form. The client form plus Route Handler is better when other clients also need the API.

**Validate with `parse` and `try/catch` instead of `safeParse`:**

```ts
try {
  const data = taskSchema.parse(body);
} catch (error) {
  // error is a ZodError
}
```

`parse` throws on invalid data. `safeParse` returns a result and is easier to read for normal checks, so it is the recommended way. Use `parse` when you want bad data to crash into a shared error handler.

**Read a form submission in a Route Handler:**

```ts
const formData = await request.formData();
const title = formData.get("title");
```

Use it when a plain HTML form (not JSON) posts to your route.

**Uncontrolled inputs with `FormData` in the client form:**

```tsx
const data = new FormData(e.currentTarget);
const title = String(data.get("title") ?? "");
```

Less code than one `useState` per field, and good for big forms. Controlled inputs are better when you need live validation or to change one field based on another.

**Use `Response.json(...)` instead of `NextResponse.json(...)`:** it works the same for plain JSON. `NextResponse` is needed for Next.js extras like cookies on the response.

**Challenge:** rewrite `TaskForm` with uncontrolled inputs and `FormData`, keeping the same Zod check.

---

## 18. Challenges and mini project

1. Show the number of finished and unfinished tasks above the list.
2. Add a `PUT` handler that replaces a whole task using `taskSchema`.
3. Make `GET /api/module-05/tasks` accept `?priority=high` as well as `?q=`.
4. Create `src/app/module-05/server-action-tasks/page.tsx` with the same form built with a Server Action that reuses `taskSchema`.
5. In `TaskForm`, add `console.log(process.env.GREETING)` and see that it prints `undefined` in the browser. Then try `NEXT_PUBLIC_APP_NAME`.

### Mini project: Contacts API

- Store contacts in memory (`src/data/contacts.ts`, using the `globalThis` pattern).
- Schema: `name` (at least 2 characters), `email` (use `z.email({ error: "Enter a valid email" })`), `phone` (optional, digits only, 7 to 15 characters).
- `GET /api/module-05/contacts` with `?q=` search on the name.
- `POST` with validation (400 with field errors), returns 201.
- `GET`, `PUT` and `DELETE` on `/api/module-05/contacts/[id]` with 404 for unknown IDs.
- A page `/module-05/contacts` with a client form (state plus Zod, same schema as the server), a list, and a Delete button.
- Test all endpoints with curl and paste the commands in your notes.

Commit message: `module 5: mini project - contacts api`

---

## 19. Common errors

- **405 Method Not Allowed:** you did not export a function with that exact method name in capital letters (`GET`, `POST`, ...).
- **Both `route.ts` and `page.tsx` in one folder:** not allowed. Move the API into its own folder.
- **"params should be awaited" in a handler:** use `const { id } = await params`.
- **`process.env.X` is `undefined`:** wrong file name (it must be `.env.local` in `practice/`), a typo in the name, or you did not restart the dev server. In the browser, only `NEXT_PUBLIC_` variables exist.
- **`cookies()` error:** you forgot `await`.
- **`Unexpected end of JSON input`:** `request.json()` on an empty body. Wrap it in `try/catch`.
- **New task does not appear:** missing `router.refresh()`, or the page lacks `force-dynamic`.
- **Hooks error:** `TaskForm` is missing `"use client"`.
- **Zod import errors:** run `npm install zod` inside `practice/`, and use `import { z } from "zod"`.
- **CORS error in the browser console:** the call goes to another origin and the API does not send the allow headers. `curl` will not show it.
- **`curl` says "no matches found" (zsh):** put the URL in quotes when it has `?`.

---

## 20. Self-check questions and answers

1. How does a Route Handler know which HTTP method it handles? **By the name of the exported function: `GET`, `POST`, and so on.**
2. Why validate on the server when the form already validates? **Anyone can call the API without the form, so only the server check protects the data.**
3. What does `safeParse` return on bad data? **`{ success: false, error }`. It does not throw.**
4. Which status code means created? Which means not found? **201 and 404.**
5. Why is `params` awaited in a dynamic route handler? **In Next.js 16 it is a Promise.**
6. Which env variables can the browser read? **Only those starting with `NEXT_PUBLIC_`.**
7. When do you need CORS headers? **When a page on another origin calls your API from the browser.**
8. When use a Server Action, and when a Route Handler? **Action for your own forms and buttons. Route Handler when other clients or services call you, or for webhooks and downloads.**
9. Why should a server component not `fetch` your own Route Handler? **It can call the data function directly, which is faster and simpler.**

---

## 21. Progress tracker

**Learned so far:**

- Module 1: setup, Git, folder routes, layouts, `<Link>`
- Module 2: dynamic routes, loading/error/not-found, server vs client components
- Module 3: server fetching, Server Actions, server-side validation
- Module 4: static vs dynamic, revalidate, streaming, Tailwind, UI kit, fonts, images, metadata
- Module 5: client forms, Zod, Route Handlers, status codes, cookies, env vars, CORS

**Coming next:**

- Module 6: MongoDB with Mongoose in Next.js (connection caching, CRUD, relations, pagination, search). It replaces our in-memory arrays.
- Module 7: PostgreSQL on Neon with Prisma
- Module 8: authentication and authorization
- Module 9: real app features and data on the client
- Module 10: testing, performance, capstone projects and deployment

---

## 22. Checklist and Git

- [ ] `.env.local` created and `.env.example` committed (and `.env.local` is **not** in `git status`)
- [ ] Tasks page: add, toggle and delete work
- [ ] Browser validation and server validation both work (checked with curl)
- [ ] Hello endpoint, query string, env variable and CORS headers work
- [ ] Cookie counter increases, and the cookie is HttpOnly
- [ ] Contacts API mini project done
- [ ] Errors and fixes written at the bottom of this file

```bash
cd "/Users/alomgir/Desktop/Claude Learning/nextjs-fullstack"
git status
git add .
git commit -m "module 5: client forms, zod and route handlers"
git tag module-05-done
git push origin main --tags
```

Check `git status` before `git add .`. If `.env.local` appears, stop and tell me.

### My own notes (errors I hit and how I fixed them)

- 

**Next:** Module 6: MongoDB with Mongoose. Ask for it when you are ready.