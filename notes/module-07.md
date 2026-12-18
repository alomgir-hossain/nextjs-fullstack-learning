# Module 7: PostgreSQL on Neon with Prisma

**Save this file as:** `notes/module-07.md`
**Your practice code goes in:** `practice/src/app/module-07/` and `practice/src/app/api/module-07/`
**Database files go in:** `practice/prisma/`, `practice/prisma.config.ts` and `practice/src/lib/`

**Before you start:** finish Module 6. You need Zod, Server Actions, `searchParams`, and the "one data layer" idea.

**Versions used:** Prisma 7. This is a big change from older tutorials. Prisma 7 needs a **driver adapter**, a `prisma.config.ts` file, the `prisma-client` generator with a required `output` folder, and the client is imported from the generated folder (not from `@prisma/client`). Also, the plain `prisma` package's "latest" tag now points to a Prisma 8 prerelease, so we **pin every package to `@7`**. If you follow an older blog post, it will break.

**What you will learn:** relational thinking (tables, rows, keys, relations), basic SQL, Neon (serverless PostgreSQL), pooled vs direct connections, the Prisma schema, migrations, the generated client, queries with `include`, filters, pagination and search, transactions, seeding, Prisma Studio, and Prisma error codes.

**What you will build:** the same library as Module 6, but relational: authors, books, members and loans, with borrow and return done in a **transaction**. Then a Store mini project.

## Contents

1. Relational thinking
2. Basic SQL you should know
3. MongoDB or PostgreSQL?
4. Neon: PostgreSQL in the cloud
5. How Prisma 7 fits together
6. Transactions
7. In Express, you would...
8. Build: setup (Neon, install, env, config)
9. Build: the schema and the first migration
10. Build: the Prisma client
11. Build: the seed script
12. Build: the data layer (queries)
13. Build: Server Actions
14. Build: the form and the page
15. Build: the JSON API
16. Prisma Studio and test with curl
17. Line-by-line explanation
18. Other ways
19. Challenges and mini project
20. Common errors
21. Self-check questions and answers
22. Progress tracker
23. Checklist and Git

---

## 1. Relational thinking

PostgreSQL stores data in **tables**. A table has **columns** (fixed types) and **rows** (one record each).

- **Primary key:** a column that identifies each row (`id`).
- **Foreign key:** a column that points to a row in another table (`authorId` points to `Author.id`). The database **enforces** it: you cannot point to an author that does not exist.
- **One to many:** one author has many books. The foreign key is on the "many" side (`Book.authorId`).
- **Many to many:** a member borrows many books, and a book is borrowed by many members over time. You need a **join table** (`Loan`) with a foreign key to each side. Loan can also carry its own data (`borrowedAt`, `returnedAt`).
- **Constraints:** `UNIQUE`, `NOT NULL`, foreign keys. They protect your data even if your code has a bug.
- **Index:** a lookup structure that makes searches on a column fast.
- **Schema first:** you decide the table shapes **before** saving data, and you change them with **migrations**.

---

## 2. Basic SQL you should know

Prisma writes SQL for you, but you must be able to read it.

| Task | SQL | Prisma |
|---|---|---|
| All books | `SELECT * FROM "Book";` | `prisma.book.findMany()` |
| Filter | `SELECT * FROM "Book" WHERE "year" > 1950;` | `findMany({ where: { year: { gt: 1950 } } })` |
| Search | `... WHERE "title" ILIKE '%farm%';` | `where: { title: { contains: "farm", mode: "insensitive" } }` |
| Sort | `... ORDER BY "createdAt" DESC;` | `orderBy: { createdAt: "desc" }` |
| Pagination | `... LIMIT 5 OFFSET 10;` | `take: 5, skip: 10` |
| One row | `SELECT * FROM "Book" WHERE "id" = 3;` | `findUnique({ where: { id: 3 } })` |
| Join | `SELECT b.*, a."name" FROM "Book" b JOIN "Author" a ON a."id" = b."authorId";` | `findMany({ include: { author: true } })` |
| Insert | `INSERT INTO "Book" ("title","authorId") VALUES ('X', 1);` | `create({ data: { title: "X", authorId: 1 } })` |
| Update | `UPDATE "Book" SET "status" = 'BORROWED' WHERE "id" = 3;` | `update({ where: { id: 3 }, data: { status: "BORROWED" } })` |
| Delete | `DELETE FROM "Book" WHERE "id" = 3;` | `delete({ where: { id: 3 } })` |
| Count | `SELECT COUNT(*) FROM "Book";` | `count()` |

Quotes around names (`"Book"`) are how PostgreSQL keeps capital letters.

---

## 3. MongoDB or PostgreSQL?

| | MongoDB (Module 6) | PostgreSQL (this module) |
|---|---|---|
| Shape | flexible documents | fixed tables and columns |
| Relations | references by hand, `populate` | real foreign keys and joins |
| Integrity | mostly in your code | enforced by the database |
| Multi-step changes | transactions exist, but less common | transactions are normal |
| Reports and grouping | aggregation pipelines | SQL |
| Changes to shape | just start saving new fields | write a migration |
| Good for | content, logs, fast prototypes | money, orders, users with relations, reports |

Neither is "better". Many real apps with orders, payments and users choose PostgreSQL. That is why you learn both.

---

## 4. Neon: PostgreSQL in the cloud

Neon is serverless PostgreSQL with a free plan.

- It can **suspend** after a period of no use. The first query after that may take a moment (a cold start).
- It has **branches**: copies of your database for testing, like Git branches.
- It gives you **two connection strings**:
  - **Pooled** (the host has `-pooler` in it): goes through a connection pooler. Use it for your **app at runtime**, where many short-lived instances connect.
  - **Direct** (no `-pooler`): a normal connection. Use it for **migrations** and CLI tools.

We call them `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct).

---

## 5. How Prisma 7 fits together

```
prisma/schema.prisma      your models (the shape of your data)
prisma.config.ts          tells the Prisma CLI where the schema is and which database to migrate
prisma/migrations/        SQL files created by migrate dev (commit these)
src/generated/prisma/     the typed client Prisma generates (do not edit, do not commit)
src/lib/prisma.ts         creates one client with the Neon adapter
```

The workflow, every time you change the schema:

1. edit `schema.prisma`
2. `npx prisma migrate dev --name what_changed` (creates and applies a migration)
3. `npx prisma generate` (rebuilds the typed client)

Prisma 7 does not run `generate` for you after `migrate dev`, so do step 3 yourself.

---

## 6. Transactions

A transaction groups steps so they **all succeed or all fail**. Borrowing a book needs two changes: create a `Loan` and mark the book `BORROWED`. If the second step failed after the first, your data would be wrong. In a transaction, a failure undoes everything.

```ts
await prisma.$transaction(async (tx) => {
  // use tx instead of prisma inside here
});
```

Another danger is **two people borrowing the same book at once**. We solve it by updating with a condition (`WHERE status = 'AVAILABLE'`) and checking how many rows changed.

---

## 7. In Express, you would...

```js
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();            // one client for the whole server

app.get("/books", async (req, res) => {
  const books = await prisma.book.findMany({ include: { author: true } });
  res.json(books);
});
```

- **Prisma itself is the same.** `findMany`, `include`, `where`, `$transaction` work the same in Express and Next.js.
- **Client creation:** Express creates one client at startup. Next.js re-runs modules on reload, so we store the client on `globalThis` (the same idea as Module 6).
- **Prisma 7 specifics:** the client is imported from `src/generated/prisma/client` and needs a driver adapter (Neon here). That is the same in Express with Prisma 7.
- **Where queries run:** a Next.js page can call a query directly. Express always goes through a route.
- **Connections:** on serverless, use the pooled URL. A long-running Express server can use a direct pool.
- **Why they differ:** same tool, different hosting model.
- **When each is better:** the same reasons as in Module 6.

---

## 8. Build: setup (Neon, install, env, config)

### Create the Neon database

1. Create an account at neon.com and a **project**. Pick the region closest to you, and PostgreSQL's default version.
2. On the project dashboard, click **Connect**. You will see a connection string. There is a switch for **connection pooling**.
3. Copy the **pooled** string (host contains `-pooler`) and the **direct** string (pooling off).

They look like:

```
postgresql://USER:PASSWORD@ep-xxxx-pooler.REGION.aws.neon.tech/neondb?sslmode=require
postgresql://USER:PASSWORD@ep-xxxx.REGION.aws.neon.tech/neondb?sslmode=require
```

### Add them to `.env.local`

```
DATABASE_URL=postgresql://...-pooler...?sslmode=require
DATABASE_URL_UNPOOLED=postgresql://...direct...?sslmode=require
```

And to `.env.example`, with fake values:

```
DATABASE_URL=postgresql://USER:PASSWORD@HOST-pooler/neondb?sslmode=require
DATABASE_URL_UNPOOLED=postgresql://USER:PASSWORD@HOST/neondb?sslmode=require
```

### Install (pin to version 7)

From `practice/`:

```bash
npm install @prisma/client@7 @prisma/adapter-neon@7 dotenv
npm install -D prisma@7 tsx
```

### Config files

Create `practice/prisma.config.ts` (in the root of `practice/`, next to `package.json`):

```ts
import { config } from "dotenv";
import { defineConfig, env } from "prisma/config";

config({ path: ".env.local" });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DATABASE_URL_UNPOOLED"),
  },
});
```

In `practice/package.json`, add this to `"scripts"` (so a fresh install, or Vercel later, generates the client):

```json
"postinstall": "prisma generate"
```

Add a line to the **root** `.gitignore` (the generated client should not be committed):

```
**/src/generated
```

If VS Code shows lint errors from generated files, add `"src/generated/**"` to the ignores list in `eslint.config.mjs`.

---

## 9. Build: the schema and the first migration

Create `practice/prisma/schema.prisma`:

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "postgresql"
}

enum BookStatus {
  AVAILABLE
  BORROWED
}

model Author {
  id        Int      @id @default(autoincrement())
  name      String   @unique
  books     Book[]
  createdAt DateTime @default(now())
}

model Book {
  id        Int        @id @default(autoincrement())
  title     String
  year      Int?
  status    BookStatus @default(AVAILABLE)
  authorId  Int
  author    Author     @relation(fields: [authorId], references: [id], onDelete: Cascade)
  loans     Loan[]
  createdAt DateTime   @default(now())
  updatedAt DateTime   @updatedAt

  @@index([authorId])
  @@index([title])
}

model Member {
  id        Int      @id @default(autoincrement())
  name      String
  email     String   @unique
  loans     Loan[]
  createdAt DateTime @default(now())
}

model Loan {
  id         Int       @id @default(autoincrement())
  bookId     Int
  memberId   Int
  borrowedAt DateTime  @default(now())
  returnedAt DateTime?
  book       Book      @relation(fields: [bookId], references: [id], onDelete: Cascade)
  member     Member    @relation(fields: [memberId], references: [id], onDelete: Cascade)

  @@index([bookId])
  @@index([memberId])
}
```

Notice there is **no `url`** in the `datasource` block. In Prisma 7 it lives in `prisma.config.ts`.

Create the tables and generate the client:

```bash
npx prisma migrate dev --name init
npx prisma generate
```

- `migrate dev` writes a SQL file into `prisma/migrations/` and runs it on Neon.
- Open the new `.sql` file and read it. It is plain `CREATE TABLE` statements.

---

## 10. Build: the Prisma client

`src/lib/prisma.ts`

```ts
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Please set DATABASE_URL in .env.local");
  }

  const adapter = new PrismaNeon({ connectionString });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
```

---

## 11. Build: the seed script

`prisma/seed.ts` (it runs outside Next.js, so it loads the env file and uses a **relative** import):

```ts
import { config } from "dotenv";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client";

config({ path: ".env.local" });

const adapter = new PrismaNeon({
  connectionString: process.env.DATABASE_URL as string,
});
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.loan.deleteMany();
  await prisma.book.deleteMany();
  await prisma.member.deleteMany();
  await prisma.author.deleteMany();

  const orwell = await prisma.author.create({ data: { name: "George Orwell" } });
  const austen = await prisma.author.create({ data: { name: "Jane Austen" } });
  const tolkien = await prisma.author.create({ data: { name: "J. R. R. Tolkien" } });

  await prisma.book.createMany({
    data: [
      { title: "Animal Farm", year: 1945, authorId: orwell.id },
      { title: "Nineteen Eighty-Four", year: 1949, authorId: orwell.id },
      { title: "Pride and Prejudice", year: 1813, authorId: austen.id },
      { title: "Emma", year: 1815, authorId: austen.id },
      { title: "The Hobbit", year: 1937, authorId: tolkien.id },
      { title: "The Fellowship of the Ring", year: 1954, authorId: tolkien.id },
    ],
  });

  await prisma.member.createMany({
    data: [
      { name: "Alomgir", email: "alomgir@example.com" },
      { name: "Sara", email: "sara@example.com" },
    ],
  });

  console.log("Seeded: 3 authors, 6 books, 2 members");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

Run it:

```bash
npx prisma db seed
```

The seed **deletes everything first**, so you can run it again whenever you want clean data.

---

## 12. Build: the data layer (queries)

`src/lib/schemas/library-sql.ts`

```ts
import { z } from "zod";

export const bookInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, { error: "Title must be at least 3 characters" })
    .max(150, { error: "Title must be 150 characters or less" }),
  authorId: z.coerce
    .number({ error: "Choose an author" })
    .int({ error: "Choose an author" })
    .positive({ error: "Choose an author" }),
  year: z.coerce
    .number({ error: "Year must be a number" })
    .int()
    .min(1000, { error: "Year must be 1000 or later" })
    .max(2100, { error: "Year must be 2100 or earlier" })
    .optional(),
});

export const loanInputSchema = z.object({
  bookId: z.coerce.number().int().positive(),
  memberId: z.coerce.number().int().positive(),
});
```

`src/lib/queries/library-sql.ts`

```ts
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

const bookInclude = {
  author: { select: { id: true, name: true } },
  loans: {
    where: { returnedAt: null },
    include: { member: { select: { id: true, name: true } } },
    take: 1,
  },
} satisfies Prisma.BookInclude;

export type BookRow = Prisma.BookGetPayload<{ include: typeof bookInclude }>;

export async function getAuthors() {
  return prisma.author.findMany({ orderBy: { name: "asc" } });
}

export async function getMembers() {
  return prisma.member.findMany({ orderBy: { name: "asc" } });
}

export async function getBooksPage(options: {
  q: string;
  page: number;
  pageSize: number;
}) {
  const { q, page, pageSize } = options;

  const where: Prisma.BookWhereInput = q
    ? { title: { contains: q, mode: "insensitive" } }
    : {};

  const [books, total] = await prisma.$transaction([
    prisma.book.findMany({
      where,
      include: bookInclude,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.book.count({ where }),
  ]);

  return {
    books,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getBookById(id: number) {
  return prisma.book.findUnique({ where: { id }, include: bookInclude });
}

export async function createBook(input: {
  title: string;
  authorId: number;
  year?: number;
}) {
  return prisma.book.create({ data: input });
}

export async function deleteBook(id: number): Promise<boolean> {
  try {
    await prisma.book.delete({ where: { id } });
    return true;
  } catch (error) {
    if (isKnownError(error, "P2025")) return false;
    throw error;
  }
}

export async function borrowBook(bookId: number, memberId: number) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.book.updateMany({
      where: { id: bookId, status: "AVAILABLE" },
      data: { status: "BORROWED" },
    });

    if (updated.count === 0) {
      return { ok: false as const, reason: "Book is not available" };
    }

    await tx.loan.create({ data: { bookId, memberId } });
    return { ok: true as const };
  });
}

export async function returnBook(bookId: number) {
  return prisma.$transaction(async (tx) => {
    const loan = await tx.loan.findFirst({
      where: { bookId, returnedAt: null },
    });

    if (!loan) {
      return { ok: false as const, reason: "Book is not borrowed" };
    }

    await tx.loan.update({
      where: { id: loan.id },
      data: { returnedAt: new Date() },
    });
    await tx.book.update({
      where: { id: bookId },
      data: { status: "AVAILABLE" },
    });
    return { ok: true as const };
  });
}

export function isKnownError(error: unknown, code: string) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === code
  );
}
```

---

## 13. Build: Server Actions

`src/app/module-07/library/actions.ts`

```ts
"use server";

import { revalidatePath } from "next/cache";
import { bookInputSchema, loanInputSchema } from "@/lib/schemas/library-sql";
import {
  borrowBook,
  createBook,
  deleteBook,
  isKnownError,
  returnBook,
} from "@/lib/queries/library-sql";

export type FormState = { error: string };

const PATH = "/module-07/library";

export async function createBookAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const rawYear = String(formData.get("year") ?? "").trim();

  const parsed = bookInputSchema.safeParse({
    title: String(formData.get("title") ?? ""),
    authorId: String(formData.get("authorId") ?? ""),
    year: rawYear === "" ? undefined : rawYear,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    await createBook(parsed.data);
  } catch (error) {
    if (isKnownError(error, "P2003")) return { error: "That author does not exist" };
    return { error: "Could not save the book" };
  }

  revalidatePath(PATH);
  return { error: "" };
}

export async function borrowAction(formData: FormData) {
  const parsed = loanInputSchema.safeParse({
    bookId: String(formData.get("bookId") ?? ""),
    memberId: String(formData.get("memberId") ?? ""),
  });
  if (!parsed.success) return;

  await borrowBook(parsed.data.bookId, parsed.data.memberId);
  revalidatePath(PATH);
}

export async function returnAction(formData: FormData) {
  const bookId = Number(formData.get("bookId"));
  if (!Number.isInteger(bookId) || bookId <= 0) return;

  await returnBook(bookId);
  revalidatePath(PATH);
}

export async function deleteBookAction(formData: FormData) {
  const bookId = Number(formData.get("bookId"));
  if (!Number.isInteger(bookId) || bookId <= 0) return;

  await deleteBook(bookId);
  revalidatePath(PATH);
}
```

---

## 14. Build: the form and the page

`src/components/module-07/BookForm.tsx`

```tsx
"use client";

import { useActionState } from "react";
import { createBookAction, type FormState } from "@/app/module-07/library/actions";

type AuthorOption = { id: number; name: string };

const initialState: FormState = { error: "" };

export default function BookForm({ authors }: { authors: AuthorOption[] }) {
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

`src/app/module-07/library/page.tsx`

```tsx
import Link from "next/link";
import {
  getAuthors,
  getBooksPage,
  getMembers,
} from "@/lib/queries/library-sql";
import BookForm from "@/components/module-07/BookForm";
import { borrowAction, deleteBookAction, returnAction } from "./actions";

type Props = {
  searchParams: Promise<{ q?: string; page?: string }>;
};

const PAGE_SIZE = 5;

export default async function LibrarySqlPage({ searchParams }: Props) {
  const { q = "", page = "1" } = await searchParams;
  const pageNumber = Math.max(1, Number.parseInt(page, 10) || 1);

  const [authors, members, result] = await Promise.all([
    getAuthors(),
    getMembers(),
    getBooksPage({ q, page: pageNumber, pageSize: PAGE_SIZE }),
  ]);

  function hrefFor(p: number) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    params.set("page", String(p));
    return `/module-07/library?${params.toString()}`;
  }

  return (
    <main className="mx-auto max-w-3xl space-y-8 p-6">
      <h1 className="text-3xl font-bold">Library (PostgreSQL + Prisma)</h1>

      <BookForm authors={authors.map((a) => ({ id: a.id, name: a.name }))} />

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
          {result.books.map((book) => {
            const borrower = book.loans[0]?.member.name;

            return (
              <li
                key={book.id}
                className="flex items-center justify-between gap-3 rounded border p-3"
              >
                <div>
                  <p className="font-semibold">{book.title}</p>
                  <p className="text-sm text-gray-600">
                    {book.author.name}
                    {book.year ? `, ${book.year}` : ""} ({book.status.toLowerCase()}
                    {borrower ? ` by ${borrower}` : ""})
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {book.status === "AVAILABLE" ? (
                    <form action={borrowAction} className="flex gap-1">
                      <input type="hidden" name="bookId" value={book.id} />
                      <select name="memberId" className="rounded border p-1 text-sm">
                        {members.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                      <button className="text-blue-600">Borrow</button>
                    </form>
                  ) : (
                    <form action={returnAction}>
                      <input type="hidden" name="bookId" value={book.id} />
                      <button className="text-blue-600">Return</button>
                    </form>
                  )}

                  <form action={deleteBookAction}>
                    <input type="hidden" name="bookId" value={book.id} />
                    <button className="text-red-600">Delete</button>
                  </form>
                </div>
              </li>
            );
          })}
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

Run `npm run dev` and open `/module-07/library`. The first load can be slow if Neon was asleep. Try: search, pagination (add books to get more than 5), borrow as Sara, see "(borrowed by Sara)", return it, delete a book.

---

## 15. Build: the JSON API

`src/app/api/module-07/books/route.ts`

```ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { bookInputSchema } from "@/lib/schemas/library-sql";
import { createBook, getBooksPage, isKnownError } from "@/lib/queries/library-sql";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);

  return NextResponse.json(await getBooksPage({ q, page, pageSize: 5 }));
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Body must be valid JSON" }, { status: 400 });
  }

  const parsed = bookInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Validation failed", errors: z.flattenError(parsed.error).fieldErrors },
      { status: 400 }
    );
  }

  try {
    const book = await createBook(parsed.data);
    return NextResponse.json(book, { status: 201 });
  } catch (error) {
    if (isKnownError(error, "P2003")) {
      return NextResponse.json({ message: "Author not found" }, { status: 404 });
    }
    throw error;
  }
}
```

`src/app/api/module-07/books/[id]/route.ts`

```ts
import { NextResponse } from "next/server";
import { deleteBook, getBookById } from "@/lib/queries/library-sql";

type Context = { params: Promise<{ id: string }> };

function parseId(value: string) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function GET(_request: Request, { params }: Context) {
  const id = parseId((await params).id);
  if (id === null) {
    return NextResponse.json({ message: "Invalid book id" }, { status: 400 });
  }

  const book = await getBookById(id);
  if (!book) {
    return NextResponse.json({ message: "Book not found" }, { status: 404 });
  }
  return NextResponse.json(book);
}

export async function DELETE(_request: Request, { params }: Context) {
  const id = parseId((await params).id);
  if (id === null) {
    return NextResponse.json({ message: "Invalid book id" }, { status: 400 });
  }

  const deleted = await deleteBook(id);
  if (!deleted) {
    return NextResponse.json({ message: "Book not found" }, { status: 404 });
  }
  return new NextResponse(null, { status: 204 });
}
```

---

## 16. Prisma Studio and test with curl

### Prisma Studio

```bash
npx prisma studio
```

It opens a page in your browser where you can see and edit every table. Look at `Book`, click an `author` relation, and look at `Loan` after you borrow a book. Stop it with `Ctrl+C`.

### curl

```bash
curl "http://localhost:3000/api/module-07/books?q=emma"

curl -X POST http://localhost:3000/api/module-07/books \
  -H "Content-Type: application/json" \
  -d '{"title":"ab","authorId":1}'

curl -X POST http://localhost:3000/api/module-07/books \
  -H "Content-Type: application/json" \
  -d '{"title":"Persuasion","authorId":999}'

curl -i http://localhost:3000/api/module-07/books/abc

curl -i http://localhost:3000/api/module-07/books/999999
```

Expected: 400 (short title), **404** (author 999 does not exist, caught from the foreign key error `P2003`), 400 (invalid id), 404 (not found).

Then use a real author id from Prisma Studio for a successful 201.

---

## 17. Line-by-line explanation

### `prisma.config.ts`

- `config({ path: ".env.local" })`: loads **our** env file. Prisma 7 does not load env files by itself, and the default would look for `.env`.
- `defineConfig`: gives you type help for the options.
- `schema`: where the models are.
- `migrations.path`: where migration files go.
- `migrations.seed`: the command `npx prisma db seed` runs. `tsx` runs TypeScript directly.
- `datasource.url: env("DATABASE_URL_UNPOOLED")`: migrations use the **direct** URL.

### `schema.prisma`

- `generator client`: `prisma-client` is the Prisma 7 generator. `output` is the folder for the generated code (it is required).
- `datasource db { provider = "postgresql" }`: no URL here in Prisma 7.
- `enum BookStatus`: the database only allows these two values.
- `@id @default(autoincrement())`: a primary key that counts up by itself.
- `@unique`: no two rows can have the same value (an author name, a member email).
- `Int?`: the question mark means the column can be `NULL` (optional year, `returnedAt`).
- `@default(now())`: the database fills the current time.
- `@updatedAt`: Prisma updates this on every change.
- `authorId Int` plus `author Author @relation(...)`: the first is the real foreign key column. The second is the relation Prisma lets you use in code.
- `fields: [authorId], references: [id]`: "my `authorId` points to `Author.id`".
- `onDelete: Cascade`: deleting an author deletes their books. (Alternatives are `Restrict`, which forbids deleting while books exist, and `SetNull`.)
- `books Book[]`: the other side of a one-to-many relation. It has no column of its own.
- `@@index([...])`: indexes for faster searches.

### `prisma.ts`

- `PrismaClient` comes from the **generated** folder, not `@prisma/client`.
- `PrismaNeon({ connectionString })`: the adapter connects Prisma to Neon. Without it, Prisma 7 refuses to start.
- We use the **pooled** `DATABASE_URL` here.
- `globalForPrisma.prisma ?? createClient()`: reuse the client if we already made one.
- The `if` saves the client on `globalThis` only in development, to survive reloads.

### `seed.ts`

- It runs outside Next.js, so it loads env itself and imports with a **relative** path.
- `deleteMany()` in order: children first (`loan`, `book`), then parents. A foreign key forbids deleting a parent that still has children (with `Cascade` it would also work, but this is clearer).
- `createMany`: inserts several rows in one query.
- `$disconnect()` in `finally`: lets the script end.

### `library-sql.ts` (queries)

- `satisfies Prisma.BookInclude`: checks the shape without widening it, so TypeScript knows exactly which fields come back.
- `Prisma.BookGetPayload<...>`: the exact result type, with `author` and `loans`.
- `loans: { where: { returnedAt: null }, take: 1 }`: only the open loan (not returned yet) and at most one.
- `contains` with `mode: "insensitive"`: a case-insensitive "contains" (`ILIKE`).
- `prisma.$transaction([a, b])`: runs both queries together and returns both results.
- `skip` and `take`: `OFFSET` and `LIMIT`.
- `findUnique`: finds one row by a unique field (like `id`).
- `delete` throws `P2025` when the row does not exist, so we catch it and return `false`.
- `borrowBook`: the interactive transaction. `updateMany({ where: { id, status: "AVAILABLE" } })` changes the row **only if** it is still available. `count === 0` means somebody got it first.
- `as const`: keeps `ok: false` as the exact value `false`, so the result type is easy to check.
- `returnBook`: find the open loan, close it, mark the book available. All or nothing.
- `error instanceof Prisma.PrismaClientKnownRequestError`: Prisma's errors with codes like `P2002`.

### `actions.ts`

- `z.coerce.number()`: form values are strings, and this converts them.
- `P2003` is a **foreign key** failure, so the author does not exist.
- The borrow and return actions ignore a failed result. (Showing a message is one of the challenges.)

### `page.tsx`

- `book.loans[0]?.member.name`: the first open loan's member, if any.
- Plain forms with hidden inputs call Server Actions directly. No client JavaScript is needed.
- `book.author.name`: the relation is required, so it is never `null` (unlike our Mongo version).

---

## 18. Other ways

**Raw SQL when Prisma's API is not enough:**

```ts
const rows = await prisma.$queryRaw<{ name: string; books: bigint }[]>`
  SELECT a."name", COUNT(b."id") AS books
  FROM "Author" a
  LEFT JOIN "Book" b ON b."authorId" = a."id"
  GROUP BY a."name"
`;
```

The tagged template passes values safely as parameters, so it does not allow SQL injection. Never build SQL by joining strings yourself. Use Prisma's normal API for most things, and raw SQL for special reports. (Note that `COUNT` returns a `bigint`.)

**`prisma db push` instead of migrations:**

```bash
npx prisma db push
```

It changes the database to match the schema **without** making a migration file. It is fast for quick experiments. For anything you will deploy, use migrations (recommended), because they record the history and can be replayed on another database.

**`@prisma/adapter-pg` instead of the Neon adapter:** works for any normal PostgreSQL (local, Supabase, a VPS). The Neon adapter is best on Neon because it uses Neon's serverless driver.

**Cursor pagination:**

```ts
prisma.book.findMany({ take: 5, cursor: { id: lastId }, skip: 1, orderBy: { id: "asc" } });
```

Faster for very large tables and for "load more" lists. Page numbers (skip and take) are simpler, so they are recommended until the table is huge.

**Nested writes:** create a parent and its children in one call.

```ts
await prisma.author.create({
  data: { name: "Mary Shelley", books: { create: [{ title: "Frankenstein", year: 1818 }] } },
});
```

**Select only the fields you need:** `select: { id: true, title: true }` returns smaller results than `include`.

---

## 19. Challenges and mini project

1. Show a message when borrowing fails (convert `borrowAction` to `useActionState`).
2. Add a page `/module-07/members/[id]` with a member's open and past loans (`include` with `orderBy`).
3. Add a "Borrowed books" filter: `?status=BORROWED`.
4. Add a Member creation form with a unique email check (`P2002`).
5. Add a `Genre` model with a many-to-many relation to `Book`, and show genres on each book.
6. Run `$queryRaw` to list authors with their book counts.

### Mini project: Store

- Models: `Category` (name, unique), `Product` (name, price as `Decimal`, stock `Int`, category relation), `Order` (createdAt, status enum `PENDING | PAID | CANCELLED`) and `OrderItem` (order, product, quantity, **price at the time of purchase**).
- `prisma/seed.ts` with 3 categories and 10 products. Re-runnable.
- `/module-07/store`: product list with search, category filter, pagination.
- A "Buy" action that creates an `Order` with one `OrderItem` **in a transaction** and **decreases stock**. If stock is not enough, nothing is saved and the user sees a message. Use `updateMany` with `stock: { gte: quantity }`.
- `/module-07/store/orders`: orders with their items and totals.
- An API `GET /api/module-07/products` with `?q=`, `?category=` and `?page=`.
- Read about `Decimal` and show prices with two decimals.
- Test with Prisma Studio and curl, and paste the commands in your notes.

Commit message: `module 7: mini project - store`

---

## 20. Common errors

- **`PrismaClientConstructorValidationError` or "needs an adapter":** you created `new PrismaClient()` without the adapter.
- **`Cannot find module '@/generated/prisma/client'`:** you did not run `npx prisma generate`, or the `output` path does not match.
- **Using `@prisma/client` in imports:** in Prisma 7 with a custom output, import from `@/generated/prisma/client` instead.
- **Installed `prisma@latest` and things look different:** the latest tag points to a Prisma 8 prerelease. Reinstall with `prisma@7`, `@prisma/client@7` and `@prisma/adapter-neon@7`.
- **"Environment variable not found: DATABASE_URL_UNPOOLED":** the `config({ path: ".env.local" })` line is missing in `prisma.config.ts`, or the variable name is misspelled.
- **`url` in the datasource block:** remove it. Prisma 7 does not allow it there.
- **`P1001: Can't reach database server`:** wrong URL, no internet, or Neon was suspended. Try again. If it keeps failing, copy the string again from the Neon dashboard.
- **Migration fails about a shadow database or permissions:** make sure `DATABASE_URL_UNPOOLED` is the **direct** string (no `-pooler`).
- **`P2002 Unique constraint failed`:** a duplicate value in a `@unique` column.
- **`P2003 Foreign key constraint failed`:** the related row does not exist.
- **`P2025 Record not found`:** `update` or `delete` on a row that is not there.
- **Slow first request:** Neon woke up from sleep. This is normal on the free plan.
- **Password with special characters fails:** encode them in the URL, or reset the password with only letters and digits.
- **Old data after changing the schema:** run `npx prisma migrate dev --name x`, and `npx prisma generate`, then restart the dev server. (`npx prisma migrate reset` wipes the data and re-applies everything. Use it only on practice databases.)

---

## 21. Self-check questions and answers

1. What is a foreign key? **A column that points to a row in another table, and the database makes sure the target exists.**
2. How do you model many-to-many in SQL? **With a join table that has a foreign key to each side (like `Loan`).**
3. Why does Prisma 7 need a driver adapter? **The client no longer includes a database driver, so you give it one (`@prisma/adapter-neon` for Neon).**
4. Why do we use a pooled URL in the app and a direct URL for migrations? **The pooler suits many short-lived app connections. Migrations need a normal direct connection.**
5. What do `migrate dev` and `generate` each do? **`migrate dev` creates and applies SQL migrations. `generate` rebuilds the typed client.**
6. Why use a transaction when borrowing a book? **Creating the loan and changing the status must both succeed or both be undone.**
7. How do we stop two people borrowing the same book at the same moment? **`updateMany` with `status: "AVAILABLE"` in the condition, then check that `count` is not 0.**
8. What does Prisma error `P2003` mean? **A foreign key constraint failed, so the related row does not exist.**
9. When would you choose PostgreSQL over MongoDB? **When data is strongly related and must stay correct (orders, payments, users with relations) or you need reports and grouping.**

---

## 22. Progress tracker

**Learned so far:**

- Module 1: setup, Git, folder routes, layouts, `<Link>`
- Module 2: dynamic routes, loading/error/not-found, server vs client components
- Module 3: server fetching, Server Actions, server-side validation
- Module 4: static vs dynamic, revalidate, streaming, Tailwind, UI kit, fonts, images, metadata
- Module 5: client forms, Zod, Route Handlers, status codes, cookies, env vars, CORS
- Module 6: MongoDB Atlas, Mongoose in Next.js, pagination, search, one data layer
- Module 7: PostgreSQL on Neon, Prisma 7, migrations, relations, transactions, seeding, Prisma Studio

**Coming next:**

- Module 8: authentication and authorization (sign up and login, password hashing, sessions with cookies, protecting pages and APIs, roles, `proxy.ts`, and a comparison with Express JWT)
- Module 9: real app features and data on the client (file upload, email, charts, CSV export, infinite scroll, SWR or TanStack Query)
- Module 10: testing, performance, capstone projects and deployment to Vercel

---

## 23. Checklist and Git

- [ ] Neon project created, with both connection strings in `.env.local` (and **not** in `git status`)
- [ ] `prisma.config.ts` and `schema.prisma` created, with **no `url`** in the datasource block
- [ ] `migrate dev` and `generate` ran, and `prisma/migrations/` has the first migration
- [ ] `npx prisma db seed` works
- [ ] Library page works: search, pagination, add, borrow, return, delete
- [ ] You looked at the tables in Prisma Studio
- [ ] The API works with curl (201, 400, 404, 204)
- [ ] Store mini project done
- [ ] Errors and fixes written at the bottom of this file

```bash
cd "/Users/alomgir/Desktop/Claude Learning/nextjs-fullstack"
git status
git add .
git commit -m "module 7: postgresql on neon with prisma 7"
git tag module-07-done
git push origin main --tags
```

Check `git status` before `git add .`:

- `.env.local` must **not** appear.
- `practice/src/generated/` must **not** appear (our `.gitignore` line handles it).
- `practice/prisma/migrations/` **should** appear. Commit it.

### My own notes (errors I hit and how I fixed them)

- 

**Next:** Module 8: authentication and authorization.