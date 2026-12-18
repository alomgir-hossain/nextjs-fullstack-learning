# Module 2: Dynamic Routes, Loading, Errors, Server vs Client

**Save this file as:** `notes/module-02.md`
**Your practice code goes in:** `practice/src/app/module-02/`
**Shared data goes in:** `practice/src/data/`
**Components go in:** `practice/src/components/module-02/`

**Before you start:** finish Module 1. You need the app running in `practice/` with Tailwind working.

**What you will learn:** dynamic routes with `[id]`, `await params`, `loading.tsx`, `error.tsx`, `not-found.tsx` and `notFound()`, server components vs client components, and `"use client"`.

**What you will build:** a books list and a book detail page with a loading screen, an error page, a 404 page and a Like button, plus a Movies mini project.

## Contents

1. Dynamic routes
2. `params` is a Promise
3. `loading.tsx`, `error.tsx`, `not-found.tsx`
4. Server vs client components
5. In Express, you would...
6. Build: the files
7. Build: the data
8. Build: the list page
9. Build: the detail page
10. Build: loading, error and not found
11. Build: the client component
12. Line-by-line explanation
13. Other ways
14. Challenges and mini project
15. Common errors
16. Self-check questions and answers
17. Checklist and Git

---

## 1. Dynamic routes

A folder named `[id]` (with square brackets) matches **any** URL part. `/books/1`, `/books/2` and `/books/abc` all use the same file.

```
app/module-02/books/[id]/page.tsx   ->   /module-02/books/anything
```

---

## 2. `params` is a Promise

In Next.js 16, the `params` prop is a **Promise**. You must wait for it:

```tsx
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <p>{id}</p>;
}
```

The page function is `async` so it can `await`. Forgetting `await` is the most common mistake in this module.

---

## 3. `loading.tsx`, `error.tsx`, `not-found.tsx`

Special files that Next.js uses automatically. You never import them.

| File | Shown when |
|---|---|
| `loading.tsx` | the page in this folder (or a child) is still waiting for data |
| `error.tsx` | the page throws an error. Must start with `"use client"` |
| `not-found.tsx` | you call `notFound()` in the page |

They apply to their own folder and everything below it.

---

## 4. Server vs client components

| | Server component (default) | Client component (`"use client"`) |
|---|---|---|
| Runs | on the server | in the browser (and pre-rendered on the server) |
| Can be `async` | yes | no |
| `useState`, `useEffect` | no | yes |
| `onClick` and other events | no | yes |
| JS sent to the browser | none | yes |
| Can read your database or secrets | yes | **never** |

**Rule of thumb:** keep everything a server component. Add `"use client"` only to the smallest part that needs state or events. `"use client"` must be the **first line** of the file.

---

## 5. In Express, you would...

```js
app.get("/books/:id", (req, res) => {
  const book = books.find((b) => b.id === req.params.id);
  if (!book) return res.status(404).send("Not found");
  res.send(`<h1>${book.title}</h1>`);
});

app.use((err, req, res, next) => res.status(500).send(err.message));
```

- **Dynamic route:** Express writes `:id` and reads `req.params.id`. Next.js uses a `[id]` folder and `await params`.
- **404:** Express sends it by hand. Next.js calls `notFound()` and shows your page.
- **Errors:** Express uses one error middleware. Next.js uses an `error.tsx` file per section.
- **Loading:** Express has no equivalent. You would build it in the browser yourself. Next.js gives you `loading.tsx`.
- **Why they differ:** Next.js owns the page, so it can show loading and error states in the right place.
- **When each is better:** Express when you only return JSON. Next.js when you also render pages.

---

## 6. Build: the files

Everything is inside `practice/`. The folder `[id]` is typed exactly with brackets.

```
src/
├── data/books.ts
├── components/module-02/LikeButton.tsx
└── app/module-02/books/
    ├── page.tsx
    ├── loading.tsx
    ├── error.tsx
    ├── not-found.tsx
    └── [id]/page.tsx
```

---

## 7. Build: the data

`src/data/books.ts`

```ts
export type Book = { id: string; title: string; author: string };

export const books: Book[] = [
  { id: "1", title: "Clean Code", author: "Robert C. Martin" },
  { id: "2", title: "The Pragmatic Programmer", author: "Andrew Hunt" },
  { id: "3", title: "Refactoring", author: "Martin Fowler" },
];
```

This is fake data. MongoDB comes later. A plain array lets us focus on routing.

---

## 8. Build: the list page

`src/app/module-02/books/page.tsx`

```tsx
import Link from "next/link";
import { books } from "@/data/books";

export default async function BooksPage() {
  await new Promise((resolve) => setTimeout(resolve, 1500));

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="mb-4 text-3xl font-bold">Books</h1>
      <ul className="space-y-2">
        {books.map((book) => (
          <li key={book.id}>
            <Link
              href={`/module-02/books/${book.id}`}
              className="text-blue-600 underline"
            >
              {book.title}
            </Link>
          </li>
        ))}
        <li>
          <Link href="/module-02/books/boom" className="text-red-600 underline">
            Trigger an error
          </Link>
        </li>
        <li>
          <Link href="/module-02/books/999" className="text-red-600 underline">
            Book that doesn&apos;t exist
          </Link>
        </li>
      </ul>
    </main>
  );
}
```

The 1.5 second wait is only there so you can see the loading screen.

---

## 9. Build: the detail page

`src/app/module-02/books/[id]/page.tsx`

```tsx
import { notFound } from "next/navigation";
import { books } from "@/data/books";
import LikeButton from "@/components/module-02/LikeButton";

export default async function BookPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (id === "boom") {
    throw new Error("Something went wrong on purpose");
  }

  const book = books.find((b) => b.id === id);
  if (!book) notFound();

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-3xl font-bold">{book.title}</h1>
      <p className="mb-4 text-gray-600">by {book.author}</p>
      <LikeButton />
    </main>
  );
}
```

---

## 10. Build: loading, error and not found

`src/app/module-02/books/loading.tsx`

```tsx
export default function Loading() {
  return <p className="p-6 text-gray-500">Loading books...</p>;
}
```

`src/app/module-02/books/error.tsx`

```tsx
"use client";

export default function Error({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <div className="p-6">
      <h2 className="text-xl font-bold text-red-600">Error: {error.message}</h2>
      <button
        onClick={reset}
        className="mt-3 rounded bg-black px-3 py-1 text-white"
      >
        Try again
      </button>
    </div>
  );
}
```

`src/app/module-02/books/not-found.tsx`

```tsx
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="p-6">
      <h2 className="text-xl font-bold">Book not found</h2>
      <Link href="/module-02/books" className="text-blue-600 underline">
        Back to books
      </Link>
    </div>
  );
}
```

---

## 11. Build: the client component

`src/components/module-02/LikeButton.tsx`

```tsx
"use client";

import { useState } from "react";

export default function LikeButton() {
  const [likes, setLikes] = useState(0);

  return (
    <button
      onClick={() => setLikes(likes + 1)}
      className="rounded bg-pink-500 px-4 py-2 text-white"
    >
      Like ({likes})
    </button>
  );
}
```

Run `npm run dev` and visit `/module-02/books`. Try everything:

- refresh the list page and watch the loading text
- click a book and press Like
- click both red links

---

## 12. Line-by-line explanation

### `[id]/page.tsx`

- `[id]`: a dynamic segment. One file handles all IDs.
- `async function`: server components can be async, so they can wait for data directly.
- `params: Promise<{ id: string }>`: in Next.js 16 `params` is a Promise.
- `await params`: unwraps it. `const { id }` is destructuring.
- `throw new Error(...)`: Next.js catches it and shows the nearest `error.tsx`.
- `books.find(...)`: looks up the book. Returns `undefined` if nothing matches.
- `notFound()`: stops rendering and shows the nearest `not-found.tsx`. It also sends a real 404 status.
- `<LikeButton />`: a client component placed inside a server page.

### `loading.tsx`

Next.js shows it automatically while the page in the same folder (and its children) is waiting. You do not import it anywhere.

### `error.tsx`

- `"use client"`: required, because error pages use browser events.
- `error`: the thrown error. `error.message` is its text.
- `reset`: a function that tries to render the page again.

### `LikeButton.tsx`

- `"use client"` is the very first line.
- `useState(0)`: a counter that remembers its value in the browser.
- `onClick`: runs in the browser when the button is clicked.

---

## 13. Other ways

**`useParams()` in a client component:**

```tsx
"use client";
import { useParams } from "next/navigation";

const { id } = useParams<{ id: string }>();
```

Useful inside a client component. For a page, reading `params` on the server is simpler, so that is the recommended way.

**`<Suspense>` instead of `loading.tsx`:** you wrap only part of a page to show a loading state for that part. `loading.tsx` covers the whole page and is the quick option. Use it first.

---

## 14. Challenges and mini project

1. Add a "Dislike" button that counts down. Put both buttons in one client component.
2. Make the error page show a "Back to books" link.
3. Add a fourth book and check that its page works.

### Mini project: Movies

- `/module-02/movies` lists 4 movies and has a `loading.tsx`
- `/module-02/movies/[id]` shows one movie
- unknown IDs show a custom not-found page
- a client "Favorite" toggle button on the detail page

Commit message: `module 2: mini project - movies`

---

## 15. Common errors

- **"params should be awaited":** you used `params.id` without `await`.
- **Hooks error in a server component:** the file uses `useState` without `"use client"`.
- **`error.tsx` ignored or crashing:** it must start with `"use client"`.
- **404 for the whole route:** the folder must be exactly `[id]`, with brackets.
- **`"use client"` after the imports:** it must be the first line.

---

## 16. Self-check questions and answers

1. How do `/books/5` and `/books/abc` use the same page? **A `[id]` folder.**
2. Why must you `await params` in Next.js 16? **`params` is a Promise.**
3. What does `notFound()` do? **Stops rendering, shows the nearest `not-found.tsx` and returns a 404 status.**
4. Why must `error.tsx` have `"use client"`? **It needs browser events, like the reset button.**
5. Can a server component use `useState`? **No. It has no browser state. Use a client component.**

---

## 17. Checklist and Git

- [ ] Books list and detail pages work
- [ ] Loading, error and 404 pages all appear when expected
- [ ] Like button works
- [ ] Movies mini project done
- [ ] Errors and fixes written at the bottom of this file

```bash
cd "/Users/alomgir/Desktop/Claude Learning/nextjs-fullstack"
git add .
git commit -m "module 2: dynamic routes, loading, errors, server vs client"
git tag module-02-done
git push origin main --tags
```

### My own notes (errors I hit and how I fixed them)

- 

**Next:** Module 3: data fetching, forms and Server Actions.