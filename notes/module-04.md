# Module 4: Rendering, Caching, Styling and UI

**Save this file as:** `notes/module-04.md`
**Your practice code goes in:** `practice/src/app/module-04/`
**Shared UI goes in:** `practice/src/components/ui/` and `practice/src/lib/`

**Before you start:** finish Module 3. You need server components, `async` pages, `loading.tsx` and `notFound()`.

**What you will learn:** static vs dynamic rendering, how to read the `next build` output, time-based caching with `revalidate`, streaming with `<Suspense>`, Tailwind in depth (responsive, hover, dark mode), reusable components with a `cn` helper, fonts with `next/font`, images with `next/image`, and metadata for SEO (`metadata` and `generateMetadata`).

**What you will build:** three pages that prove how rendering works, a small UI kit (`Button`, `Card`), a responsive product page with an image, and per-product page titles, plus a Product Catalog mini project.

## Contents

1. Static vs dynamic rendering
2. Time-based caching with `revalidate`
3. Streaming with `<Suspense>`
4. Tailwind in depth
5. Reusable components and the `cn` helper
6. Fonts
7. Images
8. Metadata and SEO
9. In Express, you would...
10. Build: the files
11. Build: the layout (font and metadata)
12. Build: the rendering pages
13. Build: the streaming page
14. Build: the UI kit
15. Build: the UI page (responsive and image)
16. Build: the product page (dynamic metadata)
17. Run `next build` and read the result
18. Line-by-line explanation
19. Other ways
20. Challenges and mini project
21. Common errors
22. Self-check questions and answers
23. Progress tracker
24. Checklist and Git

---

## 1. Static vs dynamic rendering

- **Static:** the page is built **once**, when you run `next build`. Every visitor gets the same ready-made HTML. Very fast.
- **Dynamic:** the page is built **on every request**. Needed when the page depends on the visitor or on fresh data.

Next.js chooses for you:

- A page is **dynamic** if it uses things only known at request time: `cookies()`, `headers()`, `searchParams`, or `export const dynamic = "force-dynamic"`.
- Otherwise a page is **static**.

In `npm run dev`, pages always run on request, so you cannot see the difference. You must use `npm run build` and `npm start` (section 17).

In the build output, `○` means static and `ƒ` means dynamic.

Since Next.js 15, a `fetch` is not cached by default. Next.js 16 also has an opt-in feature called Cache Components (`use cache`). We do not use it here. We use the classic model above, which is still the base of everything.

---

## 2. Time-based caching with `revalidate`

A middle option: build the page statically, but rebuild it in the background after N seconds.

```tsx
export const revalidate = 10;
```

- The first visitor after 10 seconds still gets the old page, and the rebuild starts. The next visitor gets the new one.
- Good for blog lists, product lists and anything that changes rarely.

You can also set it per fetch: `fetch(url, { next: { revalidate: 60 } })`.

And you already know `revalidatePath("/some/path")` from Module 3. It refreshes a page after a change, on demand.

---

## 3. Streaming with `<Suspense>`

If one part of a page is slow, you do not need to hold the whole page back. Wrap the slow part in `<Suspense>`:

```tsx
<Suspense fallback={<p>Loading...</p>}>
  <SlowPart />
</Suspense>
```

- The fast part of the page is sent right away.
- The slow part streams in when it is ready.
- `loading.tsx` (Module 2) is the same idea for a whole page. `<Suspense>` lets you do it for one piece.

---

## 4. Tailwind in depth

`create-next-app` installs **Tailwind v4**. There is no `tailwind.config.js`. Settings live in `globals.css`, and your classes work the same.

Ideas to know:

- **Spacing:** `p-4` padding, `m-4` margin, `gap-4` space between flex or grid children, `space-y-2` vertical space between children.
- **Layout:** `flex`, `items-center`, `justify-between`, `grid grid-cols-3`.
- **Size and text:** `max-w-2xl`, `w-full`, `text-lg`, `font-semibold`, `text-gray-600`.
- **Looks:** `rounded-lg`, `border`, `shadow-sm`, `bg-white`.
- **States:** `hover:bg-gray-100`, `focus:ring-2`, `disabled:opacity-50`.
- **Responsive (mobile first):** no prefix means all screens. `sm:` is 640px and up, `md:` 768px, `lg:` 1024px. Example: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3` is 1 column on a phone, 2 on a tablet, 3 on a laptop.
- **Dark mode:** `dark:bg-gray-900` applies when the device is in dark mode (it follows the system setting by default).

---

## 5. Reusable components and the `cn` helper

If you copy the same 10 classes everywhere, you will have a mess. Put them in a component with props.

A problem: if a component has `px-4` and you pass `px-8`, both classes are present and Tailwind may choose the wrong one. The `cn` helper fixes this:

- `clsx` joins class names and ignores `false` or `undefined`.
- `tailwind-merge` removes the conflicting ones so the last one wins.

```bash
npm install clsx tailwind-merge
```

---

## 6. Fonts

`next/font` downloads the font at build time and serves it from your own site. No flash of a different font, and no request to Google when a visitor loads your page.

```tsx
import { Inter } from "next/font/google";
const inter = Inter({ subsets: ["latin"] });
// use: className={inter.className}
```

Call the font function at the top of the file, not inside a component.

---

## 7. Images

`next/image` gives you:

- automatic resizing and modern formats (like WebP)
- lazy loading (loads when near the screen)
- no layout jump, because you give a width and height

```tsx
<Image src="/module-04/photo.jpg" alt="A photo" width={600} height={400} />
```

- Files in `public/` are used with a path starting with `/`. `public` is not in the path.
- `alt` is required, for accessibility.
- For images from another website you must allow the host in `next.config.ts` under `images.remotePatterns` (see "Other ways").

---

## 8. Metadata and SEO

Metadata is the title, description and social preview that search engines and link previews read.

- **Fixed:** `export const metadata = { title: "...", description: "..." }`
- **Depends on the URL:** `export async function generateMetadata({ params })` returns it.
- Only **server** components can export these. Not files with `"use client"`.
- A layout can set a title **template**: `template: "%s | Module 4"`. Pages then only set their own part.

---

## 9. In Express, you would...

```js
// every request is built fresh
app.get("/products/:id", async (req, res) => {
  const product = await db.getProduct(req.params.id);
  res.render("product", { product }); // title in the template's <head>
});

// static files
app.use(express.static("public"));

// caching: you add it yourself
app.use((req, res, next) => {
  res.set("Cache-Control", "public, max-age=60");
  next();
});
```

- **Rendering:** Express builds the page for every request. It has no "build once" mode. Next.js can build once (static), rebuild every N seconds, or build per request, and you pick per page.
- **Caching:** in Express you write headers or add Redis. Next.js has caching built into pages and fetches.
- **Head and SEO:** Express puts `<title>` in each template by hand. Next.js uses `metadata` and `generateMetadata`.
- **Images:** in Express you add something like `sharp` and write a route. `next/image` does resizing and lazy loading for you.
- **Fonts and CSS:** Express serves what is in `public/`. Next.js can host your fonts and remove unused CSS.
- **Why they differ:** Next.js controls the whole page, from build to browser, so it can optimize more things for you.
- **When each is better:** Express for a plain API. Next.js when pages must be fast and findable by search engines.

---

## 10. Build: the files

All inside `practice/`. First install the helpers:

```bash
npm install clsx tailwind-merge
```

Copy any JPG you like to `public/module-04/photo.jpg` (create the folder `public/module-04/` first).

```
public/module-04/photo.jpg
src/
├── lib/cn.ts
├── components/ui/
│   ├── Button.tsx
│   └── Card.tsx
└── app/module-04/
    ├── layout.tsx
    ├── page.tsx
    ├── rendering/
    │   ├── static/page.tsx
    │   ├── dynamic/page.tsx
    │   └── timed/page.tsx
    ├── streaming/page.tsx
    ├── ui/page.tsx
    └── products/[id]/page.tsx
```

---

## 11. Build: the layout (font and metadata)

`src/app/module-04/layout.tsx`

```tsx
import type { Metadata } from "next";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: {
    default: "Module 4",
    template: "%s | Module 4",
  },
  description: "Rendering, caching, styling and UI",
};

export default function Module04Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={`${inter.className} mx-auto max-w-4xl p-6`}>{children}</div>
  );
}
```

`src/app/module-04/page.tsx`

```tsx
import Link from "next/link";

const links = [
  ["/module-04/rendering/static", "Static page"],
  ["/module-04/rendering/dynamic", "Dynamic page"],
  ["/module-04/rendering/timed", "Timed page (revalidate 10s)"],
  ["/module-04/streaming", "Streaming"],
  ["/module-04/ui", "UI kit"],
  ["/module-04/products/1", "Product 1"],
];

export default function Module04Home() {
  return (
    <main>
      <h1 className="mb-4 text-3xl font-bold">Module 4</h1>
      <ul className="space-y-2">
        {links.map(([href, label]) => (
          <li key={href}>
            <Link href={href} className="text-blue-600 underline">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
```

---

## 12. Build: the rendering pages

`src/app/module-04/rendering/static/page.tsx`

```tsx
export default function StaticPage() {
  return (
    <main>
      <h1 className="text-2xl font-bold">Static</h1>
      <p>Built at: {new Date().toLocaleTimeString()}</p>
    </main>
  );
}
```

`src/app/module-04/rendering/dynamic/page.tsx`

```tsx
export const dynamic = "force-dynamic";

export default function DynamicPage() {
  return (
    <main>
      <h1 className="text-2xl font-bold">Dynamic</h1>
      <p>Rendered at: {new Date().toLocaleTimeString()}</p>
    </main>
  );
}
```

`src/app/module-04/rendering/timed/page.tsx`

```tsx
export const revalidate = 10;

export default function TimedPage() {
  return (
    <main>
      <h1 className="text-2xl font-bold">Timed (every 10 seconds)</h1>
      <p>Built at: {new Date().toLocaleTimeString()}</p>
    </main>
  );
}
```

The three pages are almost the same. Only the first lines decide how they are built.

---

## 13. Build: the streaming page

`src/app/module-04/streaming/page.tsx`

```tsx
import { Suspense } from "react";

async function SlowStats() {
  await new Promise((resolve) => setTimeout(resolve, 3000));
  return <p className="rounded border p-4">Stats: 42 visitors today</p>;
}

export default function StreamingPage() {
  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-bold">Streaming</h1>
      <p>This text shows instantly.</p>
      <Suspense fallback={<p className="text-gray-500">Loading stats...</p>}>
        <SlowStats />
      </Suspense>
    </main>
  );
}
```

Open it. The heading and text appear right away. The stats box appears 3 seconds later.

---

## 14. Build: the UI kit

`src/lib/cn.ts`

```ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

`src/components/ui/Button.tsx`

```tsx
import { cn } from "@/lib/cn";

type ButtonProps = React.ComponentProps<"button"> & {
  variant?: "primary" | "outline" | "danger";
};

const variants = {
  primary: "bg-black text-white hover:bg-gray-800",
  outline: "border border-gray-300 hover:bg-gray-100",
  danger: "bg-red-600 text-white hover:bg-red-700",
};

export default function Button({
  variant = "primary",
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "rounded px-4 py-2 font-medium transition disabled:opacity-50",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
```

`src/components/ui/Card.tsx`

```tsx
import { cn } from "@/lib/cn";

export default function Card({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "rounded-lg border border-gray-200 p-4 shadow-sm dark:border-gray-700",
        className
      )}
      {...props}
    />
  );
}
```

---

## 15. Build: the UI page (responsive and image)

`src/app/module-04/ui/page.tsx`

```tsx
import Image from "next/image";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";

export default function UiPage() {
  return (
    <main className="space-y-6">
      <h1 className="text-3xl font-bold">UI kit</h1>

      <div className="flex flex-wrap gap-3">
        <Button>Primary</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="danger">Danger</Button>
        <Button disabled>Disabled</Button>
        <Button className="px-10">Wide (px-10)</Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <h2 className="font-semibold">Card one</h2>
          <p className="text-gray-600">Resize the window.</p>
        </Card>
        <Card>
          <h2 className="font-semibold">Card two</h2>
          <p className="text-gray-600">1, 2 or 3 columns.</p>
        </Card>
        <Card>
          <h2 className="font-semibold">Card three</h2>
          <p className="text-gray-600">Switch your system to dark mode.</p>
        </Card>
      </div>

      <Image
        src="/module-04/photo.jpg"
        alt="My practice photo"
        width={600}
        height={400}
        className="h-auto w-full max-w-md rounded-lg"
      />
    </main>
  );
}
```

---

## 16. Build: the product page (dynamic metadata)

`src/app/module-04/products/[id]/page.tsx`

```tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Card from "@/components/ui/Card";

type Product = { name: string; description: string; price: number };

const products: Record<string, Product> = {
  "1": { name: "Keyboard", description: "A quiet mechanical keyboard.", price: 59 },
  "2": { name: "Mouse", description: "A light wireless mouse.", price: 29 },
};

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const product = products[id];
  if (!product) return { title: "Product not found" };
  return { title: product.name, description: product.description };
}

export default async function ProductPage({ params }: Props) {
  const { id } = await params;
  const product = products[id];
  if (!product) notFound();

  return (
    <main>
      <Card>
        <h1 className="text-2xl font-bold">{product.name}</h1>
        <p className="text-gray-600">{product.description}</p>
        <p className="mt-2 text-xl">${product.price}</p>
      </Card>
    </main>
  );
}
```

Open `/module-04/products/1` and look at the **browser tab title**. It should read "Keyboard | Module 4". Open `/module-04/products/2` and the title changes.

---

## 17. Run `next build` and read the result

Stop the dev server (`Ctrl+C`), then:

```bash
npm run build
npm start
```

Find your pages in the build output:

- `/module-04/rendering/static` should be `○` (static)
- `/module-04/rendering/dynamic` should be `ƒ` (dynamic)
- `/module-04/rendering/timed` should be `○` with a revalidate time

Other module pages may show different symbols. That is fine. Only check the ones above.

Now open http://localhost:3000/module-04/rendering/static and refresh a few times. The time **never changes**. It is the time of the build.

Do the same with `dynamic`. The time changes on every refresh.

With `timed`: refresh quickly, and the time stays. Wait over 10 seconds, refresh twice. The time updates.

Stop the server with `Ctrl+C` and go back to `npm run dev` for normal work.

---

## 18. Line-by-line explanation

### `layout.tsx`

- `import type { Metadata }`: a TypeScript-only import. It exists for type checking and disappears after compiling.
- `Inter({ subsets: ["latin"] })`: loads the Inter font for Latin letters only. Fewer characters means a smaller file.
- `const inter` is declared outside the component, so it runs once.
- `title: { default, template }`: `default` is used when a page has no title. `template` wraps page titles, and `%s` is replaced by the page's title.
- `inter.className`: a generated class name that applies the font.
- `${inter.className} mx-auto ...`: a template string that joins the font class with Tailwind classes.

### Rendering pages

- `new Date().toLocaleTimeString()`: the current time as text. It only runs where the page is built, so it shows when the page was built.
- `export const dynamic = "force-dynamic"`: a special named export that Next.js reads. It forces a build per request.
- `export const revalidate = 10`: another special export. Rebuild at most once every 10 seconds.

### `streaming/page.tsx`

- `SlowStats` is an `async` component that waits 3 seconds.
- `StreamingPage` is **not** async. That lets the page shell be sent at once.
- `<Suspense fallback={...}>`: shows the fallback until `SlowStats` finishes.

### `cn.ts`

- `ClassValue`: the type of anything `clsx` accepts (strings, arrays, objects, false).
- `...inputs`: collects all arguments into an array.
- `twMerge(clsx(inputs))`: joins them, then removes conflicts. `px-4` and `px-10` together become only `px-10`.

### `Button.tsx`

- `React.ComponentProps<"button">`: all normal button props (`onClick`, `disabled`, `type`...).
- `& { variant?: ... }`: adds our own prop to them.
- `variants[variant]`: picks the classes for the chosen style.
- `{ variant = "primary", className, ...props }`: takes out `variant` and `className`, and keeps the rest in `props`.
- `{...props}`: gives all remaining props to the real `<button>`.
- `className` passed last in `cn(...)` wins conflicts, so you can override styles.

### `ui/page.tsx`

- `grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3`: one column by default, two from 640px, three from 1024px.
- `flex flex-wrap gap-3`: a row that wraps to the next line when it runs out of space.
- `width={600} height={400}`: the image's real shape. It reserves space so the page does not jump.
- `h-auto w-full max-w-md`: Tailwind sets the display size. `max-w-md` is 28rem.

### `products/[id]/page.tsx`

- `Record<string, Product>`: an object whose keys are strings and values are `Product`.
- `type Props`: defined once and used by both functions.
- `generateMetadata`: Next.js calls it before rendering to get the title. It receives the same `params` Promise.
- `if (!product) notFound()`: same as Module 2.

---

## 19. Other ways

**CSS Modules instead of Tailwind:**

```css
/* button.module.css */
.button { background: black; color: white; padding: 8px 16px; }
```

```tsx
import styles from "./button.module.css";
<button className={styles.button}>Save</button>
```

Class names are made unique for you, so there are no clashes. It is good when you prefer writing real CSS or you need complex animations. Tailwind is faster for most UI, so it is the recommended choice here.

**A plain `<img>` instead of `<Image>`:**

```tsx
<img src="/module-04/photo.jpg" alt="Photo" />
```

It is simpler and fine for tiny icons. But it does not resize, optimize or lazy load, so large photos will be slower. Use `<Image>` for real photos.

**Remote images:** allow the host first in `next.config.ts`:

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [{ protocol: "https", hostname: "picsum.photos" }],
  },
};

export default nextConfig;
```

Then use `<Image src="https://picsum.photos/600/400" alt="Random" width={600} height={400} />`. Restart the dev server after changing the config.

**Static `metadata` vs `generateMetadata`:** use the fixed `metadata` object when the title never changes, and `generateMetadata` when it depends on data or the URL.

**`revalidate` as a fetch option vs a page export:** `fetch(url, { next: { revalidate: 60 } })` controls one request. `export const revalidate = 60` controls the whole page. Use the fetch option when one page mixes fast-changing and slow-changing data.

**Challenge:** rewrite the `Card` component so it takes a `title` prop and renders it in an `<h2>`.

---

## 20. Challenges and mini project

1. Add a `size` prop to `Button` (`"sm" | "lg"`) that changes padding and text size.
2. Add a third product and a "Back to home" link on the product page.
3. Add a `dark:` style to the `SlowStats` box so it looks good in dark mode.
4. In `streaming/page.tsx`, add a second `<Suspense>` with a 5 second part, and watch both parts arrive separately.

### Mini project: Product Catalog

- `/module-04/catalog` shows 6 products in a responsive grid (1, 2 or 3 columns), using your `Card`
- each product has a photo (use `<Image>`), a name, a price and a "View" `Button` that links to its page
- `/module-04/catalog/[id]` shows one product, with its own tab title using `generateMetadata`
- the product page has a "Reviews" section that takes 2 seconds to load, inside `<Suspense>`
- run `npm run build` and write down which of your pages are `○` and which are `ƒ`, and why

Commit message: `module 4: mini project - product catalog`

---

## 21. Common errors

- **"Image is missing required width/height":** `<Image>` needs `width` and `height` (or `fill`).
- **"hostname is not configured under images":** you used a remote image without `remotePatterns`. Add the host and restart the server.
- **Image shows nothing:** the file is not in `public/module-04/` or the file name does not match exactly.
- **Time never changes in the static page:** correct. Run it with `npm run build` and `npm start` to see the real result, and use `force-dynamic` when you need fresh values.
- **Time changes on every refresh in `npm run dev`:** also correct. Dev mode does not behave like production.
- **"You are attempting to export metadata from a client component":** remove `"use client"` from that file, or move the metadata to a server file.
- **`Module not found: clsx`:** run `npm install clsx tailwind-merge` inside `practice/`.
- **Class overrides do not work:** you used a plain string instead of `cn(...)`, so conflicting classes were both kept.
- **Font does not load:** the font function must be called at the top level of the file, and the build needs internet access to download it.

---

## 22. Self-check questions and answers

1. What is the difference between static and dynamic rendering? **Static is built once at build time. Dynamic is built on every request.**
2. What do `○` and `ƒ` mean in the build output? **`○` is static, `ƒ` is dynamic.**
3. What does `export const revalidate = 10` do? **Serves the built page and rebuilds it in the background after 10 seconds.**
4. Why use `<Suspense>`? **To send the fast part of a page at once and stream the slow part when ready.**
5. What problem does `tailwind-merge` solve? **Conflicting classes, like `px-4` and `px-10`, so the last one wins.**
6. Why does `<Image>` need `width` and `height`? **To reserve space so the layout does not jump while the image loads.**
7. When do you need `generateMetadata` instead of `metadata`? **When the title or description depends on the URL or on data.**
8. Can a client component export `metadata`? **No. Only server components can.**

---

## 23. Progress tracker

**Learned so far:**

- Module 1: setup, Git, folder routes, layouts, `<Link>`
- Module 2: dynamic routes, loading/error/not-found, server vs client components
- Module 3: fetching in server components, Server Actions, validation
- Module 4: static vs dynamic, revalidate, streaming, Tailwind, UI kit, fonts, images, metadata

**Coming next (the plan to finish in 10 modules, nothing skipped):**

- Module 5: client forms with state, Zod validation, and the Route Handlers backend (`route.ts`, `Request` and `NextResponse`, cookies, headers, environment variables, CORS)
- Module 6: MongoDB with Mongoose in Next.js (connection caching, CRUD, relations, pagination, search)
- Module 7: PostgreSQL on Neon with Prisma (schema, migrations, client, relations, pagination, search, transactions, seeding, Prisma Studio)
- Module 8: authentication and authorization (NextAuth credentials, sessions, JWT, roles, `proxy.ts`, a hand-written JWT login compared with Express)
- Module 9: real app features and data on the client (file upload, email, charts, CSV export, infinite scroll, SWR or TanStack Query)
- Module 10: testing, quality and performance, the capstone projects, and deployment to Vercel

Modules 8 to 10 are big. You may need more than one real day for each, and that is fine.

---

## 24. Checklist and Git

- [ ] Static, dynamic and timed pages behave as described after `npm run build` and `npm start`
- [ ] Streaming page shows the text first and the stats later
- [ ] `Button` and `Card` work, and `cn` fixes the `px-10` override
- [ ] The grid changes columns when you resize the window
- [ ] The image shows, and the product tab titles change
- [ ] Product Catalog mini project done
- [ ] Errors and fixes written at the bottom of this file

```bash
cd "/Users/alomgir/Desktop/Claude Learning/nextjs-fullstack"
git add .
git commit -m "module 4: rendering, caching, styling and UI"
git tag module-04-done
git push origin main --tags
```

### My own notes (errors I hit and how I fixed them)

- 

**Next:** Module 5: client forms, Zod validation and Route Handlers. Ask for it when you are ready.