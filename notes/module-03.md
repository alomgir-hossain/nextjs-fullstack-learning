# Module 3: Data Fetching, Forms and Server Actions

**Save this file as:** `notes/module-03.md`
**Your practice code goes in:** `practice/src/app/module-03/`
**Shared data goes in:** `practice/src/data/`
**Components go in:** `practice/src/components/module-03/`

**Before you start:** finish Module 2. You need to understand server vs client components and `"use client"`.

**What you will learn:** fetching data in a server component, handling fetch errors, fetching in parallel, forms with Server Actions, `"use server"`, validating on the server, `revalidatePath`, `useActionState` and pending states, and why Server Actions are public endpoints.

**What you will build:** a posts page that fetches from an outside API, and a to-do app that adds and deletes items with Server Actions, plus a Notes mini project.

## Contents

1. Fetching data in a server component
2. Handling fetch errors
3. Fetching in parallel
4. Server Actions
5. Validation and security
6. In Express, you would...
7. Build: the files
8. Build: the posts page
9. Build: the to-do data store
10. Build: the Server Actions
11. Build: the to-do page and delete
12. Build: the add form (client component)
13. Line-by-line explanation
14. Other ways
15. Challenges and mini project
16. Common errors
17. Self-check questions and answers
18. Checklist and Git

---

## 1. Fetching data in a server component

A server component can be `async`, so you fetch with `await` directly. No `useEffect`, no loading state in your code.

```tsx
const res = await fetch("https://jsonplaceholder.typicode.com/posts?_limit=5");
const posts = await res.json();
```

- The fetch runs **on the server**, so the browser receives finished HTML.
- Since Next.js 15, fetch results are **not cached by default**. Every request fetches fresh data.
- `loading.tsx` (Module 2) covers the waiting time automatically.

---

## 2. Handling fetch errors

`fetch` does not throw on a 404 or 500 response. It only throws if the network fails. Check `res.ok` yourself:

```tsx
if (!res.ok) {
  throw new Error("Failed to load posts");
}
```

Throwing sends the user to the nearest `error.tsx`.

---

## 3. Fetching in parallel

Two awaits one after the other wait twice as long. Start both at once:

```tsx
const [posts, users] = await Promise.all([getPosts(), getUsers()]);
```

---

## 4. Server Actions

A **Server Action** is an `async` function that runs on the server and that a form can call directly.

```ts
"use server";

export async function addTodo(formData: FormData) {
  const title = formData.get("title");
  // runs on the server
}
```

```tsx
<form action={addTodo}>
  <input name="title" />
  <button>Add</button>
</form>
```

- `"use server"` at the top of a file marks all its exports as Server Actions.
- `name="title"` on the input is the key you read with `formData.get("title")`.
- After a mutation, call `revalidatePath("/some/path")` so Next.js refreshes that page's data.
- You can `redirect("/some/path")` from an action after it finishes.

---

## 5. Validation and security

A Server Action is a **public endpoint**. Anyone can send a request to it, not only your form. So:

- Always **validate on the server**. Browser checks like `required` are only for convenience.
- Never trust `formData` values. They are always strings or files. Convert and check them.
- Never put secrets in a client component. Secrets belong in server code only.

---

## 6. In Express, you would...

```js
app.use(express.urlencoded({ extended: true }));

app.post("/todos", (req, res) => {
  const title = (req.body.title || "").trim();
  if (title.length < 3) return res.status(400).send("Too short");
  todos.push({ id: crypto.randomUUID(), title });
  res.redirect("/todos");
});
```

- **Express:** you write a POST route, set up body parsing, and send a response or redirect yourself. The browser form must point at the route URL.
- **Next.js:** the form calls a function. There is no route URL to write, no body parser, and `revalidatePath` refreshes the page data.
- **Why they differ:** Next.js connects the form and the server function for you, so the code that changes data sits next to the page that shows it.
- **When each is better:** Express when many different clients (mobile app, other services) call one API. Server Actions when your own Next.js pages submit forms. Route Handlers (a later module) are the Next.js way to build an API for other clients.

---

## 7. Build: the files

```
src/
├── data/todos.ts
├── components/module-03/AddTodoForm.tsx
└── app/module-03/
    ├── posts/
    │   ├── page.tsx
    │   └── loading.tsx
    └── todos/
        ├── page.tsx
        └── actions.ts
```

---

## 8. Build: the posts page

`src/app/module-03/posts/page.tsx`

```tsx
type Post = { id: number; title: string; body: string };

async function getPosts(): Promise<Post[]> {
  const res = await fetch("https://jsonplaceholder.typicode.com/posts?_limit=5");
  if (!res.ok) throw new Error("Failed to load posts");
  return res.json();
}

export default async function PostsPage() {
  const posts = await getPosts();

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="mb-4 text-3xl font-bold">Posts</h1>
      <ul className="space-y-4">
        {posts.map((post) => (
          <li key={post.id} className="rounded border p-3">
            <h2 className="font-semibold">{post.title}</h2>
            <p className="text-gray-600">{post.body}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
```

`src/app/module-03/posts/loading.tsx`

```tsx
export default function Loading() {
  return <p className="p-6 text-gray-500">Loading posts...</p>;
}
```

Visit `/module-03/posts`. The data comes from an outside API, fetched on the server.

---

## 9. Build: the to-do data store

We have no database yet, so we keep the list in memory. It resets when the server restarts. MongoDB replaces this in a later module.

`src/data/todos.ts`

```ts
export type Todo = { id: string; title: string };

const globalForTodos = globalThis as unknown as { todos?: Todo[] };

const todos: Todo[] =
  globalForTodos.todos ??
  (globalForTodos.todos = [{ id: "1", title: "Learn Server Actions" }]);

export function getTodos(): Todo[] {
  return todos;
}

export function addTodoToStore(title: string) {
  todos.push({ id: crypto.randomUUID(), title });
}

export function removeTodoFromStore(id: string) {
  const index = todos.findIndex((t) => t.id === id);
  if (index !== -1) todos.splice(index, 1);
}
```

Storing the array on `globalThis` stops the dev server from resetting it every time a file reloads.

---

## 10. Build: the Server Actions

`src/app/module-03/todos/actions.ts`

```ts
"use server";

import { revalidatePath } from "next/cache";
import { addTodoToStore, removeTodoFromStore } from "@/data/todos";

export type FormState = { error: string };

export async function addTodo(
  prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const title = String(formData.get("title") ?? "").trim();

  if (title.length < 3) {
    return { error: "Title must be at least 3 characters" };
  }

  await new Promise((resolve) => setTimeout(resolve, 800));

  addTodoToStore(title);
  revalidatePath("/module-03/todos");
  return { error: "" };
}

export async function deleteTodo(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  removeTodoFromStore(id);
  revalidatePath("/module-03/todos");
}
```

The 800 ms wait only exists so you can see the pending state.

---

## 11. Build: the to-do page and delete

`src/app/module-03/todos/page.tsx`

```tsx
import { getTodos } from "@/data/todos";
import { deleteTodo } from "./actions";
import AddTodoForm from "@/components/module-03/AddTodoForm";

export const dynamic = "force-dynamic";

export default function TodosPage() {
  const todos = getTodos();

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="mb-4 text-3xl font-bold">To-dos</h1>

      <AddTodoForm />

      <ul className="mt-6 space-y-2">
        {todos.map((todo) => (
          <li key={todo.id} className="flex items-center justify-between rounded border p-2">
            <span>{todo.title}</span>
            <form action={deleteTodo}>
              <input type="hidden" name="id" value={todo.id} />
              <button className="text-red-600">Delete</button>
            </form>
          </li>
        ))}
      </ul>
    </main>
  );
}
```

`export const dynamic = "force-dynamic"` tells Next.js to build this page on every request, because our in-memory list changes.

---

## 12. Build: the add form (client component)

`src/components/module-03/AddTodoForm.tsx`

```tsx
"use client";

import { useActionState } from "react";
import { addTodo, type FormState } from "@/app/module-03/todos/actions";

const initialState: FormState = { error: "" };

export default function AddTodoForm() {
  const [state, formAction, isPending] = useActionState(addTodo, initialState);

  return (
    <form action={formAction} className="space-y-2">
      <input
        name="title"
        placeholder="New to-do"
        className="w-full rounded border p-2"
      />
      {state.error && <p className="text-red-600">{state.error}</p>}
      <button
        disabled={isPending}
        className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
      >
        {isPending ? "Adding..." : "Add"}
      </button>
    </form>
  );
}
```

Run `npm run dev` and visit `/module-03/todos`. Try:

- add a to-do with 1 or 2 letters and see the error
- add a valid one and watch the button say "Adding..."
- delete an item
- stop and restart the server, and see the list reset

---

## 13. Line-by-line explanation

### `posts/page.tsx`

- `type Post`: the shape of one post, for TypeScript.
- `getPosts()`: a small helper that fetches and returns the list. Keeping it separate keeps the page short.
- `res.ok`: `true` for status 200 to 299. If false, we throw, and `error.tsx` would handle it.
- `res.json()`: reads the response body as JSON.
- `await getPosts()`: possible because the page is an `async` server component.

### `actions.ts`

- `"use server"`: every exported function here is a Server Action.
- `prevState`: the last result returned. `useActionState` passes it first.
- `formData.get("title") ?? ""`: the value, or an empty string if missing. `String(...)` forces it to be a string. `.trim()` removes outer spaces.
- `return { error: "..." }`: sends the message back to the form. Nothing is thrown.
- `revalidatePath(...)`: marks that page's data as old so the next view fetches fresh data.
- `deleteTodo(formData)`: reads the hidden input `id`.

### `AddTodoForm.tsx`

- `"use client"`: it uses a hook (`useActionState`).
- `useActionState(addTodo, initialState)` returns three values: the current `state`, a `formAction` to put on the form, and `isPending` while the action runs.
- `action={formAction}`: the form submits to our action, with no `onSubmit`, no `fetch`, no `preventDefault`.
- `{state.error && <p>...}`: shows the message only when it is not empty.
- `disabled={isPending}`: stops double submits.
- The form clears itself after a successful submit.

### `todos/page.tsx`

- It is a **server component**, so it can read the store directly.
- `<form action={deleteTodo}>`: a form in a server component can call an action directly.
- `<input type="hidden" name="id" ...>`: sends the item's id without showing it.

---

## 14. Other ways

**`useFormStatus` for the pending state:**

```tsx
"use client";
import { useFormStatus } from "react-dom";

function SubmitButton() {
  const { pending } = useFormStatus();
  return <button disabled={pending}>{pending ? "Adding..." : "Add"}</button>;
}
```

It must be in a component **inside** the form. It is neat when the button is its own reusable piece. `useActionState` already gives us `isPending`, so we used that.

**Binding the id instead of a hidden input:**

```tsx
<form action={deleteTodo.bind(null, todo.id)}>
```

The action then becomes `deleteTodo(id: string)`. It is shorter, and good once you are used to `bind`. The hidden input is easier to read for now.

**Caching a fetch for 60 seconds:**

```tsx
fetch(url, { next: { revalidate: 60 } });
```

Use it for data that changes rarely, so you do not call the outside API on every visit.

---

## 15. Challenges and mini project

1. Show the number of to-dos above the list.
2. Reject duplicate titles with an error message.
3. Fetch `https://jsonplaceholder.typicode.com/users?_limit=3` too, and use `Promise.all` to load users and posts together.

### Mini project: Notes

- `/module-03/notes` lists notes (title and text)
- a form adds a note, with validation (title at least 3 characters, text required)
- each note has a Delete button
- store notes in memory in `src/data/notes.ts`
- the add button shows a pending state

Commit message: `module 3: mini project - notes`

---

## 16. Common errors

- **"use server" file exports a non-function:** a file with `"use server"` may only export `async` functions. Put types in the same file with `export type` (types are fine) or in another file.
- **Hooks error in the form component:** `useActionState` needs `"use client"` at the top.
- **List does not update after adding:** you forgot `revalidatePath(...)`, or the path is wrong.
- **`formData.get` returns `null`:** the input has no `name` attribute.
- **List resets after saving a file:** the store is not on `globalThis`.
- **Hydration or stale data on the todos page:** missing `export const dynamic = "force-dynamic"`.

---

## 17. Self-check questions and answers

1. Why can a server component `await fetch(...)` directly? **Server components can be `async`, and the fetch runs on the server.**
2. Does `fetch` throw on a 404? **No. Check `res.ok` yourself.**
3. What does `"use server"` do? **Marks exported functions as Server Actions that run on the server.**
4. Why validate on the server even if the form validates? **Server Actions are public endpoints. Anyone can send requests, so browser checks cannot be trusted.**
5. What does `revalidatePath` do? **Marks a page's data as old so it is fetched fresh on the next view.**
6. Why is the form component a client component? **It uses `useActionState`, which is a hook.**

---

## 18. Checklist and Git

- [ ] Posts page loads data from the outside API
- [ ] To-do add works, with validation and a pending state
- [ ] Delete works
- [ ] Notes mini project done
- [ ] Errors and fixes written at the bottom of this file

```bash
cd "/Users/alomgir/Desktop/Claude Learning/nextjs-fullstack"
git add .
git commit -m "module 3: data fetching, forms and server actions"
git tag module-03-done
git push origin main --tags
```

### My own notes (errors I hit and how I fixed them)

- 

**Next:** Module 4. Tell me when you are ready, and I will give you the next file.