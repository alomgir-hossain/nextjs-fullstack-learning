# Module 6: MongoDB with Mongoose in Next.js

**Save this file as:** `notes/module-06.md`
**Your practice code goes in:** `practice/src/app/module-06/` and `practice/src/app/api/module-06/`
**Shared code goes in:** `practice/src/lib/`, `practice/src/models/` and `practice/src/components/module-06/`

**Before you start:** finish Module 5. You need Zod, Route Handlers, Server Actions, `await params`, and env files.

**You already know:** MongoDB and Mongoose from the MERN stack. So this module focuses on what is **different in Next.js**: caching the connection, registering models safely, sending data to client components, and sharing one data layer between pages, Server Actions and API routes.

**What you will learn:** MongoDB Atlas setup, a cached Mongoose connection, schemas and models with TypeScript, `lean()` and plain objects, `populate`, pagination and search with `searchParams`, validating with Zod and Mongoose together, duplicate key errors, and ObjectId checks.

**What you will build:** a library app (authors and books) with a search box, pagination, add, delete and status toggle, plus the same data through a JSON API. Then a Blog mini project.

## Contents

1. MongoDB Atlas setup
2. What is different in Next.js
3. The cached connection
4. Schemas and models
5. Reading data: `lean`, `populate`, plain objects
6. Pagination and search
7. One data layer for everything
8. In Express, you would...
9. Build: setup
10. Build: connection, models, schemas
11. Build: the data layer (queries)
12. Build: Server Actions
13. Build: forms and the page
14. Build: the JSON API
15. Test the API with curl
16. Line-by-line explanation
17. Other ways
18. Challenges and mini project
19. Common errors
20. Self-check questions and answers
21. Progress tracker
22. Checklist and Git

---

## 1. MongoDB Atlas setup

Atlas is MongoDB's free cloud database. The screen names may change a little, but the steps are the same.

1. Create an account at mongodb.com and open **Atlas**.
2. Create a project, then **create a free cluster** (the free tier is called M0).
3. **Database Access:** add a database user with a username and a password. Use only letters and digits in the password for now, because special characters must be URL-encoded in the connection string.
4. **Network Access:** add your current IP address. (For deployment, Module 10, we will allow all addresses and rely on a strong password.)
5. **Connect, Drivers:** copy the connection string. It looks like:

```
mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
```

6. Put the **database name** after the host, before the `?`:

```
mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/library?retryWrites=true&w=majority
```

MongoDB creates the `library` database the first time you save something.

If you have MongoDB installed on your Mac, `mongodb://127.0.0.1:27017/library` works too.

Never commit this string. It contains your password.

---

## 2. What is different in Next.js

In Express you connect once, then start listening:

```js
mongoose.connect(process.env.MONGODB_URI).then(() => app.listen(3000));
```

In Next.js:

- There is no `app.listen` step you control.
- In development, a file edit reloads modules, so your connection code runs again and again.
- On serverless hosting (Vercel), many short-lived instances start, and each one could open its own connection.

Without care, you open a new connection on every reload or request, and Atlas runs out of connections. The fix is to **keep the connection on `globalThis`** and reuse it.

Also new:

- Models must be registered **only once**, or you get `OverwriteModelError`.
- Server components can read the database **directly**. No `fetch` to your own API.
- Data sent from a server component to a client component must be **plain** (strings, numbers, plain objects). Mongoose documents and `ObjectId` values are not.

---

## 3. The cached connection

`connectDB()` runs at the start of every function that touches the database. The first call connects. Later calls return the same connection.

Two cached values:

- `conn`: the finished connection
- `promise`: a connection in progress, so two simultaneous calls do not open two connections

If connecting fails, we clear the promise so the next call can try again.

We check the env variable **inside** the function, not at the top of the file, so a missing `MONGODB_URI` does not break `next build` for pages that never touch the database.

---

## 4. Schemas and models

- A schema describes a document. A model is the tool for queries.
- `InferSchemaType` builds a TypeScript type from the schema, so you do not write it twice.
- `{ timestamps: true }` adds `createdAt` and `updatedAt`.
- References: `{ type: Schema.Types.ObjectId, ref: "Author" }`.
- Export with `models.Book || model("Book", schema)`. The `models.Book` part reuses the model if it already exists.
- `unique: true` creates a unique **index**. It is not a validator. A duplicate causes error code `11000`.

---

## 5. Reading data: `lean`, `populate`, plain objects

- `.lean()` returns plain JavaScript objects instead of full Mongoose documents. It is faster and has less to serialize.
- `.populate("author", "name")` replaces the author ID with `{ _id, name }`.
- Even with `lean`, `_id` is an `ObjectId` object. React cannot pass it to a client component or turn it into JSON the way you want. Convert to a string with `_id.toString()`.
- We map every result into a small **view type** (`BookView`) with `id` as a string. Pages and APIs use view types, never raw documents.

---

## 6. Pagination and search

**Pagination** with `skip` and `limit`:

```ts
Book.find(filter).skip((page - 1) * pageSize).limit(pageSize);
Book.countDocuments(filter); // total, for the page count
```

**Search** with a case-insensitive regular expression on the title. Always **escape** the user's text, or characters like `.` or `(` act as pattern symbols (and a bad pattern can crash your query).

**URL state:** keep the search text and page number in the URL (`?q=orwell&page=2`). A page reads them from `searchParams` (a Promise in Next.js 16). The URL can be shared and bookmarked, and the back button works. A search box can be a plain HTML form with `method="get"`, with no JavaScript needed.

---

## 7. One data layer for everything

Put every database call in **one file** (`lib/queries/library.ts`). The page, the Server Actions and the API routes all call those functions. Then:

- validation and database code is written once
- the page, the API and the actions can never disagree
- later, switching the database means changing one file

---

## 8. In Express, you would...

```js
mongoose.connect(process.env.MONGODB_URI);               // once, at startup

app.get("/books", async (req, res) => {
  const page = Number(req.query.page) || 1;
  const books = await Book.find().populate("author").skip((page - 1) * 5).limit(5);
  res.json(books);                                        // _id becomes a string in JSON
});
```

- **Connection:** Express connects once at startup. Next.js caches it on `globalThis` and calls `connectDB()` where needed.
- **Models:** Express files run once. Next.js can re-run them on reload, so you use `models.X || model(...)`.
- **Reading data:** Express always goes through a route and `res.json`. A Next.js page can call the query function directly.
- **Serialization:** `res.json` turns `ObjectId` into a string for you. Passing data to a client component does not, so you map to plain objects.
- **Why they differ:** Next.js runs your code in many places (pages, actions, routes), possibly on serverless instances that come and go.
- **When each is better:** a long-running Express server keeps one pool for its whole life, which suits heavy traffic. Next.js suits an app where pages and API live together.

---

## 9. Build: setup

From `practice/`:

```bash
npm install mongoose
```

Add to `.env.local` (use **your** string):

```
MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/library?retryWrites=true&w=majority
```

Add the name only to `.env.example`:

```
MONGODB_URI=mongodb+srv://USER:PASSWORD@HOST/library
```

Restart `npm run dev`.

Files:

```
src/
├── lib/
│   ├── mongodb.ts
│   ├── schemas/library.ts
│   └── queries/library.ts
├── models/
│   ├── Author.ts
│   └── Book.ts
├── components/module-06/
│   ├── AuthorForm.tsx
│   └── BookForm.tsx
└── app/
    ├── module-06/library/
    │   ├── page.tsx
    │   └── actions.ts
    └── api/module-06/
        ├── authors/route.ts
        └── books/
            ├── route.ts
            └── [id]/route.ts
```

---

## 10. Build: connection, models, schemas

`src/lib/mongodb.ts`

```ts
import mongoose from "mongoose";

type MongooseCache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

const globalForMongoose = globalThis as unknown as {
  mongooseCache?: MongooseCache;
};

const cached: MongooseCache =
  globalForMongoose.mongooseCache ??
  (globalForMongoose.mongooseCache = { conn: null, promise: null });

export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("Please set MONGODB_URI in .env.local");
  }

  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    cached.promise = mongoose.connect(uri, { bufferCommands: false });
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null;
    throw error;
  }

  return cached.conn;
}
```

`src/models/Author.ts`

```ts
import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const authorDbSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      minlength: 2,
      maxlength: 80,
    },
  },
  { timestamps: true }
);

export type AuthorDoc = InferSchemaType<typeof authorDbSchema>;

export const Author: Model<AuthorDoc> =
  models.Author || model<AuthorDoc>("Author", authorDbSchema);
```

`src/models/Book.ts`

```ts
import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const bookDbSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 150 },
    author: {
      type: Schema.Types.ObjectId,
      ref: "Author",
      required: true,
      index: true,
    },
    year: { type: Number, min: 1000, max: 2100 },
    status: {
      type: String,
      enum: ["available", "borrowed"],
      default: "available",
    },
  },
  { timestamps: true }
);

export type BookDoc = InferSchemaType<typeof bookDbSchema>;

export const Book: Model<BookDoc> =
  models.Book || model<BookDoc>("Book", bookDbSchema);
```

`src/lib/schemas/library.ts` (the Zod schemas)

```ts
import { z } from "zod";

export const objectIdPattern = /^[a-f\d]{24}$/i;

export const authorSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: "Name must be at least 2 characters" })
    .max(80, { error: "Name must be 80 characters or less" }),
});

export const bookSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, { error: "Title must be at least 3 characters" })
    .max(150, { error: "Title must be 150 characters or less" }),
  authorId: z.string().regex(objectIdPattern, { error: "Choose an author" }),
  year: z.coerce
    .number({ error: "Year must be a number" })
    .int()
    .min(1000, { error: "Year must be 1000 or later" })
    .max(2100, { error: "Year must be 2100 or earlier" })
    .optional(),
});

export const statusSchema = z.object({
  status: z.enum(["available", "borrowed"], {
    error: "Status must be available or borrowed",
  }),
});
```

Why both Zod **and** Mongoose rules? Zod checks input early and gives friendly messages per field. Mongoose rules protect the database no matter who writes to it.

---

## 11. Build: the data layer (queries)

`src/lib/queries/library.ts`

```ts
import { connectDB } from "@/lib/mongodb";
import { objectIdPattern } from "@/lib/schemas/library";
import { Author } from "@/models/Author";
import { Book } from "@/models/Book";

export type AuthorView = { id: string; name: string };

export type BookView = {
  id: string;
  title: string;
  year: number | null;
  status: "available" | "borrowed";
  author: AuthorView | null;
};

type IdLike = { toString(): string };

type PopulatedBook = {
  _id: IdLike;
  title: string;
  year?: number;
  status: "available" | "borrowed";
  author: { _id: IdLike; name: string } | null;
};

function toBookView(doc: PopulatedBook): BookView {
  return {
    id: doc._id.toString(),
    title: doc.title,
    year: doc.year ?? null,
    status: doc.status,
    author: doc.author
      ? { id: doc.author._id.toString(), name: doc.author.name }
      : null,
  };
}

function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function isDuplicateKey(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: number }).code === 11000
  );
}

export async function getAuthors(): Promise<AuthorView[]> {
  await connectDB();
  const authors = await Author.find().sort({ name: 1 }).lean();
  return authors.map((a) => ({ id: a._id.toString(), name: a.name }));
}

export async function createAuthor(name: string): Promise<AuthorView> {
  await connectDB();
  const author = await Author.create({ name });
  return { id: author._id.toString(), name: author.name };
}

export async function getBooksPage(options: {
  q: string;
  page: number;
  pageSize: number;
}) {
  await connectDB();
  const { q, page, pageSize } = options;

  const filter = q ? { title: { $regex: escapeRegex(q), $options: "i" } } : {};

  const [docs, total] = await Promise.all([
    Book.find(filter)
      .populate("author", "name")
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    Book.countDocuments(filter),
  ]);

  return {
    books: (docs as unknown as PopulatedBook[]).map(toBookView),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getBookById(id: string): Promise<BookView | null> {
  if (!objectIdPattern.test(id)) return null;
  await connectDB();
  const doc = await Book.findById(id).populate("author", "name").lean();
  return doc ? toBookView(doc as unknown as PopulatedBook) : null;
}

export async function createBook(input: {
  title: string;
  authorId: string;
  year?: number;
}): Promise<string | null> {
  await connectDB();
  const authorExists = await Author.exists({ _id: input.authorId });
  if (!authorExists) return null;

  const book = await Book.create({
    title: input.title,
    author: input.authorId,
    year: input.year,
  });
  return book._id.toString();
}

export async function setBookStatus(
  id: string,
  status: "available" | "borrowed"
): Promise<boolean> {
  if (!objectIdPattern.test(id)) return false;
  await connectDB();
  const updated = await Book.findByIdAndUpdate(
    id,
    { status },
    { new: true, runValidators: true }
  );
  return updated !== null;
}

export async function deleteBook(id: string): Promise<boolean> {
  if (!objectIdPattern.test(id)) return false;
  await connectDB();
  const deleted = await Book.findByIdAndDelete(id);
  return deleted !== null;
}
```

`getBooksPage` imports `Book`, and `Book` refers to `"Author"`. Because this file also imports `Author`, both models are registered before `populate` runs. Forgetting that import causes `MissingSchemaError`.

---

## 12. Build: Server Actions

`src/app/module-06/library/actions.ts`

```ts
"use server";

import { revalidatePath } from "next/cache";
import { authorSchema, bookSchema, objectIdPattern } from "@/lib/schemas/library";
import {
  createAuthor,
  createBook,
  deleteBook,
  isDuplicateKey,
  setBookStatus,
} from "@/lib/queries/library";

export type FormState = { error: string };

const PATH = "/module-06/library";

export async function createAuthorAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const parsed = authorSchema.safeParse({
    name: String(formData.get("name") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    await createAuthor(parsed.data.name);
  } catch (error) {
    if (isDuplicateKey(error)) return { error: "That author already exists" };
    return { error: "Could not save the author" };
  }

  revalidatePath(PATH);
  return { error: "" };
}

export async function createBookAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const rawYear = String(formData.get("year") ?? "").trim();

  const parsed = bookSchema.safeParse({
    title: String(formData.get("title") ?? ""),
    authorId: String(formData.get("authorId") ?? ""),
    year: rawYear === "" ? undefined : rawYear,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    const id = await createBook(parsed.data);
    if (!id) return { error: "That author does not exist" };
  } catch {
    return { error: "Could not save the book" };
  }

  revalidatePath(PATH);
  return { error: "" };
}

export async function toggleStatusAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const current = String(formData.get("status") ?? "");
  if (!objectIdPattern.test(id)) return;

  await setBookStatus(id, current === "available" ? "borrowed" : "available");
  revalidatePath(PATH);
}

export async function deleteBookAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!objectIdPattern.test(id)) return;

  await deleteBook(id);
  revalidatePath(PATH);
}
```

---

## 13. Build: forms and the page

`src/components/module-06/AuthorForm.tsx`

```tsx
"use client";

import { useActionState } from "react";
import { createAuthorAction, type FormState } from "@/app/module-06/library/actions";

const initialState: FormState = { error: "" };

export default function AuthorForm() {
  const [state, formAction, isPending] = useActionState(
    createAuthorAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-2">
      <h2 className="font-semibold">Add author</h2>
      <input name="name" placeholder="Author name" className="w-full rounded border p-2" />
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button
        disabled={isPending}
        className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
      >
        {isPending ? "Saving..." : "Add author"}
      </button>
    </form>
  );
}
```

`src/components/module-06/BookForm.tsx`

```tsx
"use client";

import { useActionState } from "react";
import { createBookAction, type FormState } from "@/app/module-06/library/actions";
import type { AuthorView } from "@/lib/queries/library";

const initialState: FormState = { error: "" };

export default function BookForm({ authors }: { authors: AuthorView[] }) {
  const [state, formAction, isPending] = useActionState(
    createBookAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-2">
      <h2 className="font-semibold">Add book</h2>
      <input name="title" placeholder="Title" className="w-full rounded border p-2" />
      <select name="authorId" defaultValue="" className="w-full rounded border p-2">
        <option value="" disabled>
          Choose an author
        </option>
        {authors.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
      <input name="year" placeholder="Year (optional)" className="w-full rounded border p-2" />
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button
        disabled={isPending}
        className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
      >
        {isPending ? "Saving..." : "Add book"}
      </button>
    </form>
  );
}
```

`src/app/module-06/library/page.tsx`

```tsx
import Link from "next/link";
import { getAuthors, getBooksPage } from "@/lib/queries/library";
import AuthorForm from "@/components/module-06/AuthorForm";
import BookForm from "@/components/module-06/BookForm";
import { deleteBookAction, toggleStatusAction } from "./actions";

type Props = {
  searchParams: Promise<{ q?: string; page?: string }>;
};

const PAGE_SIZE = 5;

export default async function LibraryPage({ searchParams }: Props) {
  const { q = "", page = "1" } = await searchParams;
  const pageNumber = Math.max(1, Number.parseInt(page, 10) || 1);

  const [authors, result] = await Promise.all([
    getAuthors(),
    getBooksPage({ q, page: pageNumber, pageSize: PAGE_SIZE }),
  ]);

  function hrefFor(p: number) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    params.set("page", String(p));
    return `/module-06/library?${params.toString()}`;
  }

  return (
    <main className="mx-auto max-w-3xl space-y-8 p-6">
      <h1 className="text-3xl font-bold">Library (MongoDB)</h1>

      <section className="grid gap-6 sm:grid-cols-2">
        <AuthorForm />
        <BookForm authors={authors} />
      </section>

      <section className="space-y-3">
        <form method="get" className="flex gap-2">
          <input
            name="q"
            defaultValue={q}
            placeholder="Search by title"
            className="flex-1 rounded border p-2"
          />
          <button className="rounded border px-4 py-2">Search</button>
        </form>

        <p className="text-sm text-gray-500">
          {result.total} book(s), page {result.page} of {result.pages}
        </p>

        <ul className="space-y-2">
          {result.books.map((book) => (
            <li
              key={book.id}
              className="flex items-center justify-between rounded border p-3"
            >
              <div>
                <p className="font-semibold">{book.title}</p>
                <p className="text-sm text-gray-600">
                  {book.author?.name ?? "Unknown author"}
                  {book.year ? `, ${book.year}` : ""} ({book.status})
                </p>
              </div>
              <div className="flex gap-3">
                <form action={toggleStatusAction}>
                  <input type="hidden" name="id" value={book.id} />
                  <input type="hidden" name="status" value={book.status} />
                  <button className="text-blue-600">
                    {book.status === "available" ? "Borrow" : "Return"}
                  </button>
                </form>
                <form action={deleteBookAction}>
                  <input type="hidden" name="id" value={book.id} />
                  <button className="text-red-600">Delete</button>
                </form>
              </div>
            </li>
          ))}
        </ul>

        <nav className="flex justify-between">
          {result.page > 1 ? (
            <Link href={hrefFor(result.page - 1)} className="text-blue-600 underline">
              Previous
            </Link>
          ) : (
            <span />
          )}
          {result.page < result.pages && (
            <Link href={hrefFor(result.page + 1)} className="text-blue-600 underline">
              Next
            </Link>
          )}
        </nav>
      </section>
    </main>
  );
}
```

Run `npm run dev`, open `/module-06/library`, add two authors and some books (add more than 5 to see pagination), search, borrow, delete. Open Atlas, **Browse Collections**, and see your `authors` and `books` collections.

---

## 14. Build: the JSON API

`src/app/api/module-06/authors/route.ts`

```ts
import { NextResponse } from "next/server";
import { getAuthors } from "@/lib/queries/library";

export async function GET() {
  return NextResponse.json(await getAuthors());
}
```

`src/app/api/module-06/books/route.ts`

```ts
import { NextResponse } from "next/server";
import { bookSchema } from "@/lib/schemas/library";
import { z } from "zod";
import { createBook, getBookById, getBooksPage } from "@/lib/queries/library";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);

  const result = await getBooksPage({ q, page, pageSize: 5 });
  return NextResponse.json(result);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Body must be valid JSON" }, { status: 400 });
  }

  const parsed = bookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Validation failed", errors: z.flattenError(parsed.error).fieldErrors },
      { status: 400 }
    );
  }

  const id = await createBook(parsed.data);
  if (!id) {
    return NextResponse.json({ message: "Author not found" }, { status: 404 });
  }

  return NextResponse.json(await getBookById(id), { status: 201 });
}
```

`src/app/api/module-06/books/[id]/route.ts`

```ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { objectIdPattern, statusSchema } from "@/lib/schemas/library";
import { deleteBook, getBookById, setBookStatus } from "@/lib/queries/library";

type Context = { params: Promise<{ id: string }> };

function invalidId() {
  return NextResponse.json({ message: "Invalid book id" }, { status: 400 });
}

function notFound() {
  return NextResponse.json({ message: "Book not found" }, { status: 404 });
}

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  if (!objectIdPattern.test(id)) return invalidId();

  const book = await getBookById(id);
  return book ? NextResponse.json(book) : notFound();
}

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  if (!objectIdPattern.test(id)) return invalidId();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Body must be valid JSON" }, { status: 400 });
  }

  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Validation failed", errors: z.flattenError(parsed.error).fieldErrors },
      { status: 400 }
    );
  }

  const updated = await setBookStatus(id, parsed.data.status);
  return updated ? NextResponse.json(await getBookById(id)) : notFound();
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;
  if (!objectIdPattern.test(id)) return invalidId();

  const deleted = await deleteBook(id);
  return deleted ? new NextResponse(null, { status: 204 }) : notFound();
}
```

---

## 15. Test the API with curl

```bash
curl http://localhost:3000/api/module-06/authors
```

Copy one author `id` from the answer, then use it below (replace `AUTHOR_ID` and `BOOK_ID`):

```bash
curl "http://localhost:3000/api/module-06/books?q=the&page=1"

curl -X POST http://localhost:3000/api/module-06/books \
  -H "Content-Type: application/json" \
  -d '{"title":"ab","authorId":"AUTHOR_ID"}'

curl -X POST http://localhost:3000/api/module-06/books \
  -H "Content-Type: application/json" \
  -d '{"title":"Animal Farm","authorId":"AUTHOR_ID","year":1945}'

curl -X PATCH http://localhost:3000/api/module-06/books/BOOK_ID \
  -H "Content-Type: application/json" \
  -d '{"status":"borrowed"}'

curl -i http://localhost:3000/api/module-06/books/not-an-id

curl -X DELETE -i http://localhost:3000/api/module-06/books/BOOK_ID
```

Expected: 400 for the short title, 201 for the good one, 200 with the changed status, 400 for the invalid ID, and 204 for delete.

---

## 16. Line-by-line explanation

### `mongodb.ts`

- `typeof mongoose`: the type of the whole Mongoose library object. `mongoose.connect` resolves to it.
- `globalThis as unknown as {...}`: attaches our cache to the global object so it survives hot reloads.
- `?? (globalForMongoose.mongooseCache = {...})`: use the saved cache, or create and save a new one.
- `bufferCommands: false`: if not connected, queries fail at once instead of waiting silently.
- `catch` sets `cached.promise = null` so a failed attempt is not remembered forever.

### Models

- `new Schema({...}, { timestamps: true })`: fields, then options.
- `Model<AuthorDoc>`: tells TypeScript what the model's documents look like.
- `models.Author || model(...)`: reuse if already registered.
- `index: true` on `author`: speeds up "all books of this author".

### `library.ts` (schemas)

- `objectIdPattern`: 24 hexadecimal characters, the shape of an ObjectId.
- `z.coerce.number()`: turns the string `"1945"` into the number `1945`.
- `.optional()`: `undefined` is allowed. That is why the action sends `undefined` when the year box is empty.

### `queries/library.ts`

- `IdLike`: any value with `toString()`. It matches `ObjectId` without importing it.
- `toBookView`: the only place where documents become plain objects.
- `doc.year ?? null`: `null` serializes well, and `undefined` does not exist in JSON.
- `escapeRegex`: puts a backslash before special characters.
- `$regex` and `$options: "i"`: a case-insensitive match.
- `Promise.all([find, count])`: both queries run at the same time.
- `docs as unknown as PopulatedBook[]`: `lean` and `populate` typing is loose, so we state the shape we know is true.
- `Math.ceil(total / pageSize)`: the number of pages. `Math.max(1, ...)` keeps at least one page.
- `Author.exists({ _id })`: returns a small object or `null`, cheaper than loading the author.
- `findByIdAndUpdate(..., { new: true, runValidators: true })`: `new` returns the updated document, and `runValidators` makes Mongoose check the enum on updates (it does not by default).

### `actions.ts`

- `_prev`: required first argument of `useActionState` actions, unused here.
- `parsed.error.issues[0].message`: the first message. Simple and enough for a short form.
- `isDuplicateKey`: turns MongoDB's code `11000` into a friendly message.
- Toggle and delete actions check the ID format first, so a tampered form cannot send nonsense to the database.

### `page.tsx`

- `searchParams: Promise<{...}>`: a Promise in Next.js 16, so we `await` it. Using it makes the page dynamic.
- `Number.parseInt(page, 10) || 1`: `NaN` becomes `1`.
- `<form method="get">`: submits to the same URL with `?q=...`. No JavaScript is involved.
- `defaultValue={q}`: keeps the search text in the box after searching.
- `hrefFor`: builds links that keep the search text and change only the page.
- The page imports **server** functions and renders. Only `AuthorForm` and `BookForm` are client components, and they receive only plain data (`authors`).

### API routes

- The API calls the same `queries` functions as the page.
- `invalidId()` and `notFound()` are small helpers so each handler stays short.
- The `PATCH` route only accepts `status` here. That is a choice: accept only what you intend to allow.

---

## 17. Other ways

**Unsafe but quick: spreading the body into the model.**

```ts
await Book.create(await request.json()); // do not do this
```

It lets callers set any field, including ones you did not intend. Validate with Zod first (recommended), then pass only known fields.

**Text index instead of regex search:**

```ts
bookDbSchema.index({ title: "text" });
Book.find({ $text: { $search: q } });
```

It matches whole words and ranks results, and is faster on big collections. It does not match parts of words. A regex does, so we used it for simple search-as-you-type behavior.

**Storing the author's name inside each book (embedding) instead of a reference:**

```ts
author: { name: String }
```

It avoids `populate`, so reads are faster. But if an author's name changes you must update every book. Use references when data is shared and changes; embed when it belongs to one parent and is read together.

**Cursor pagination instead of `skip`:**

```ts
Book.find({ _id: { $gt: lastId } }).limit(5);
```

Faster on very large collections because `skip` has to walk past the skipped documents. Page numbers are simpler for users, so `skip` is recommended until you have many thousands of documents.

**Aggregation instead of two queries** when you need grouped numbers:

```ts
Book.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]);
```

---

## 18. Challenges and mini project

1. Add a status filter (`?status=borrowed`) to the page and to the API.
2. Add a `loading.tsx` for `/module-06/library` and an `error.tsx` that shows "Could not reach the database".
3. Show counts per status above the list, using `Book.aggregate`.
4. Add an edit form for a book, using a Server Action with `findByIdAndUpdate`.
5. Add a unique-title-per-author rule with a compound unique index `{ title: 1, author: 1 }`, and handle the `11000` error.

### Mini project: Blog

- Models: `Post` (title, `slug` unique, content, tags array, `author` reference to the existing `Author`) and `Comment` (`post` reference, text, timestamps).
- `/module-06/blog`: list posts with search (title) and pagination, 5 per page.
- `/module-06/blog/[slug]`: the post with its comments (a separate `Comment.find({ post })` query), a 404 for unknown slugs, and a form to add a comment (Server Action).
- Deleting a post also deletes its comments (`Comment.deleteMany({ post })`).
- One data-layer file used by the page and by `/api/module-06/posts` (GET, POST, DELETE).
- Zod for input, Mongoose for rules, view types with string `id`s.
- Test the API with curl and paste the commands in your notes.

Commit message: `module 6: mini project - blog`

---

## 19. Common errors

- **`MongooseServerSelectionError`:** your IP is not in Atlas **Network Access**, the cluster is paused, or the URL is wrong.
- **`bad auth` or `Authentication failed`:** wrong username or password. Special characters in the password must be URL-encoded (`@` becomes `%40`). The easiest fix is a password with only letters and digits.
- **`MONGODB_URI` is `undefined`:** wrong file name or location (must be `.env.local` in `practice/`), or you did not restart the dev server.
- **`OverwriteModelError`:** you exported `model(...)` without `models.X ||`.
- **`MissingSchemaError: Schema hasn't been registered for model "Author"`:** the file that runs `populate` never imported the `Author` model.
- **"Only plain objects can be passed to Client Components":** you passed a Mongoose document or an `ObjectId`. Map to a view type with string IDs.
- **`CastError`:** a malformed ObjectId reached a query. Check IDs with `objectIdPattern` first.
- **`E11000 duplicate key`:** a unique index was violated. Catch code `11000`.
- **Many connections warning in Atlas:** `connectDB` is not caching on `globalThis`, or you connect in several files.
- **Page does not update after a change:** missing `revalidatePath`.
- **Hooks error in a form:** missing `"use client"`.

---

## 20. Self-check questions and answers

1. Why cache the connection on `globalThis`? **Reloads and serverless instances re-run the code. Without a cache, each run opens a new connection.**
2. What does `models.Book || model("Book", schema)` prevent? **`OverwriteModelError` when the file runs again.**
3. What does `.lean()` do? **Returns plain JavaScript objects instead of Mongoose documents.**
4. Why convert `_id` to a string before sending data to a client component? **`ObjectId` is not a plain value React can pass.**
5. Why escape the search text before using `$regex`? **Characters like `.` or `(` would act as pattern symbols and could break or change the search.**
6. Is `unique: true` a validator? **No. It creates an index, and a duplicate produces error code 11000.**
7. Why keep all database calls in one file? **The page, the actions and the API share the same logic and cannot disagree.**
8. Why does `findByIdAndUpdate` need `runValidators: true`? **Update queries skip schema validators by default.**
9. What is the benefit of putting `q` and `page` in the URL? **The state can be shared and bookmarked, and the back button works.**

---

## 21. Progress tracker

**Learned so far:**

- Module 1: setup, Git, folder routes, layouts, `<Link>`
- Module 2: dynamic routes, loading/error/not-found, server vs client components
- Module 3: server fetching, Server Actions, server-side validation
- Module 4: static vs dynamic, revalidate, streaming, Tailwind, UI kit, fonts, images, metadata
- Module 5: client forms, Zod, Route Handlers, status codes, cookies, env vars, CORS
- Module 6: MongoDB Atlas, cached Mongoose connection, models, references, pagination, search, one data layer

**Coming next:**

- Module 7: PostgreSQL on Neon with Prisma (the same library idea, done the relational way)
- Module 8: authentication and authorization
- Module 9: real app features and data on the client
- Module 10: testing, performance, capstone projects and deployment

---

## 22. Checklist and Git

- [ ] Atlas cluster, user and IP access set up
- [ ] `MONGODB_URI` in `.env.local` (and **not** in `git status`)
- [ ] Library page: add author, add book, search, pagination, borrow/return, delete
- [ ] You saw the collections in Atlas
- [ ] The API works with curl (201, 400, 404 and 204 all checked)
- [ ] Blog mini project done
- [ ] Errors and fixes written at the bottom of this file

```bash
cd "/Users/alomgir/Desktop/Claude Learning/nextjs-fullstack"
git status
git add .
git commit -m "module 6: mongodb with mongoose, library app"
git tag module-06-done
git push origin main --tags
```

Check `git status` before `git add .`. If `.env.local` appears, stop and tell me.

### My own notes (errors I hit and how I fixed them)

- 

**Next:** Module 7: PostgreSQL, Neon and Prisma.