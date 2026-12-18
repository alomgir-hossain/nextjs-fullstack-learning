# Module 1: Setup, Git, Project Tour, First Pages

**Save this file as:** `notes/module-01.md`
**Your practice code goes in:** `practice/src/app/module-01/`

**Before you start:** Node 20.9 or newer, npm, and VS Code with the `code` command. (You have Node v26.13.0, npm 11.20.0 and VS Code 1.150.0.)

**What you will learn:** the repo structure, Git and GitHub setup, creating a Next.js 16 app, what each generated file does, how Next.js differs from React and Express, folder-based routing, layouts and `<Link>`.

**What you will build:** an app in `practice/` with a home route, an About route and one shared layout, plus an "About me" mini project.

## Contents

1. Check your tools
2. The repo structure
3. Create the Git repo
4. Root files
5. Create the Next.js app
6. Tour of the generated files
7. Next.js vs React vs Express
8. Build: your first routes
9. Line-by-line explanation
10. Other ways
11. Challenges and mini project
12. Common errors
13. Self-check questions and answers
14. Checklist and Git

---

## 1. Check your tools

```bash
node -v
npm -v
code -v
```

Next.js needs Node 20.9 or newer. If `code -v` is not found, open VS Code, press `Cmd+Shift+P` and run **Shell Command: Install 'code' command in PATH**.

---

## 2. The repo structure

```
nextjs-fullstack/          (one GitHub repo, git init once, here)
├── README.md
├── .gitignore
├── notes/
│   ├── module-01.md
│   └── ... module-10.md
├── practice/              (Next.js app: Modules 1 to 10)
└── projects/              (capstone apps, later)
```

- Run `git init` **only once**, in the top folder. Never inside `practice/` or `projects/`.
- Each app has its own `package.json`, `node_modules` and `.env.local`. Always `cd` into the right app before running it.
- Do not create this repo inside another repo (for example inside `fullstack-mobile-learning`).

---

## 3. Create the Git repo

From the `nextjs-fullstack` folder:

```bash
git status
```

- "fatal: not a git repository" is the good result. Continue.
- If it shows a branch name, a parent folder is already a repo. Stop and fix that first.

```bash
git init
git branch -M main
```

`git init` starts tracking the folder. `git branch -M main` names the main branch `main`.

---

## 4. Root files

```bash
mkdir -p notes projects
touch README.md .gitignore
code .
```

`.gitignore`:

```
node_modules
.next
.env
.env.local
.DS_Store
```

`README.md`:

```md
# Next.js Full Stack in 10 Modules

My learning log: Next.js (App Router, TypeScript, Tailwind), MongoDB, PostgreSQL, Prisma, auth and deployment.

- `practice/`: lesson code, one folder per module
- `notes/`: what I learned in each module
- `projects/`: capstone apps
```

Never commit `.env` files. They hold passwords. The `.gitignore` above blocks them.

---

## 5. Create the Next.js app

The `practice` folder must be empty.

```bash
cd practice
npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm
npm run dev
```

What the flags mean: TypeScript, Tailwind, ESLint, App Router, a `src` folder, the `@/` import alias, and npm. If it asks other questions (for example about React Compiler), choose **No** for now.

Open http://localhost:3000. You should see the starter page. Stop the server with `Ctrl+C`.

---

## 6. Tour of the generated files

| File | What it is |
|---|---|
| `src/app/page.tsx` | home page, URL `/` |
| `src/app/layout.tsx` | root layout, the only file with `<html>` and `<body>` |
| `src/app/globals.css` | global styles, including Tailwind |
| `public/` | static files such as images |
| `next.config.ts` | Next.js settings |
| `package.json` | scripts (`dev`, `build`, `start`) and dependencies |
| `tsconfig.json` | TypeScript settings, including the `@/` alias |

Open each one and read it. Do not change them yet.

---

## 7. Next.js vs React vs Express

- **React with Vite:** UI only, in the browser. You add the router, the data layer and the backend yourself.
- **Next.js:** UI, routing from folders, server rendering and a backend (Route Handlers) in one project.
- **Same as React:** components, JSX, props, `className`.
- **New:** no `<Route>`. The folder is the route.

### In Express, you would...

```js
app.get("/module-01", (req, res) => res.send("<h1>Hello</h1>"));
app.get("/module-01/about", (req, res) => res.send("<h1>About</h1>"));
```

- **Express:** routes are code. You build the HTML or use a template engine.
- **Next.js:** a folder with `page.tsx` is the route, and the page is a React component.
- **Why they differ:** tying URLs to files lets Next.js optimize (preloading, code splitting). Express is a general server and leaves that to you.
- **When each is better:** Express for a pure API you fully control. Next.js for pages and an API together.

---

## 8. Build: your first routes

Create three files in `practice/`.

`src/app/module-01/layout.tsx`

```tsx
export default function Module01Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-2xl p-6">
      <p className="text-sm text-gray-500">Module 1 layout</p>
      {children}
    </div>
  );
}
```

`src/app/module-01/page.tsx`

```tsx
import Link from "next/link";

export default function Module01Page() {
  return (
    <main>
      <h1 className="text-3xl font-bold">Module 1: Hello, Next.js</h1>
      <Link href="/module-01/about" className="text-blue-600 underline">
        Go to About
      </Link>
    </main>
  );
}
```

`src/app/module-01/about/page.tsx`

```tsx
export default function AboutPage() {
  return <h1 className="text-2xl">About page</h1>;
}
```

Visit `/module-01` and `/module-01/about`. The layout wraps both pages. Click the link and notice that the page does not fully reload.

---

## 9. Line-by-line explanation

### `layout.tsx`

- `export default function Module01Layout(...)`: layout files must export one component as default. The name is up to you.
- `{ children }`: props destructuring, same as React.
- `{ children: React.ReactNode }`: the TypeScript type. `ReactNode` means anything React can render.
- `mx-auto`: auto left and right margin, which centers the box.
- `max-w-2xl`: never wider than 42rem.
- `p-6`: 1.5rem padding on all sides.
- `className`: JSX's name for `class`.
- `{children}`: where the current page appears, like `<Outlet />` in React Router.

### `page.tsx`

- `import Link from "next/link"`: navigates without a full reload and preloads pages in the background.
- The default export of `page.tsx` is what makes the folder visitable.
- `<main>`: semantic HTML for the main content.
- `text-3xl font-bold`: large, bold text.
- `href="/module-01/about"`: the destination, as a full path from the root.
- `text-blue-600 underline`: blue, underlined text.

### `about/page.tsx`

The smallest page: one component returning an `<h1>`. The folder name `about` becomes the URL part `/about`.

None of these files has `"use client"`, so they are all **server components**. Module 2 explains what that means.

---

## 10. Other ways

**Arrow function component:**

```tsx
const AboutPage = () => <h1 className="text-2xl">About page</h1>;
export default AboutPage;
```

It is shorter for tiny components but needs a separate `export default` line. The function declaration is recommended because the Next.js docs use it and it reads clearly.

**`<a>` instead of `<Link>`:** it works but reloads the whole page and loses preloading. Use `<Link>` for internal links and `<a>` for outside sites.

---

## 11. Challenges and mini project

1. Rewrite the About page as an arrow function and check that it still works.
2. Add a `/module-01/contact` page and link to it from the home page.

### Mini project: About me

- `/module-01/me`: your name and a short bio
- `/module-01/skills`: a list of your skills
- links between all pages, including back to `/module-01`
- Tailwind styling of your choice

Commit message: `module 1: mini project - about me`

---

## 12. Common errors

- **404 on your page:** the file must be named exactly `page.tsx`, in the right folder.
- **"Port 3000 is in use":** another dev server is running. Stop it, or accept the port Next.js offers.
- **`create-next-app` says the folder is not empty:** empty `practice/` first.
- **Tailwind has no effect:** check that `globals.css` is imported in the root `layout.tsx`. It is by default.
- **Error about `<html>` in a nested layout:** only the root layout has `<html>` and `<body>`.

---

## 13. Self-check questions and answers

1. Which file turns a folder into a visitable URL? **`page.tsx`.**
2. What does `{children}` represent in a layout? **The page (or nested layout) shown inside it.**
3. Why use `<Link>` instead of `<a>` for internal links? **No full reload, plus preloading.**
4. Where does `<html>` appear, and why not in nested layouts? **Only in the root layout. Nested layouts sit inside it.**
5. How is this different from `app.get(...)` in Express? **Express lists routes in code. Next.js uses folders and files as routes.**

---

## 14. Checklist and Git

- [ ] Git repo with a root `.gitignore`, README and `notes/`
- [ ] Next.js app running in `practice/`
- [ ] Two routes and one layout working
- [ ] Mini project done
- [ ] Errors and fixes written at the bottom of this file

```bash
cd "/Users/alomgir/Desktop/Claude Learning/nextjs-fullstack"
git add .
git commit -m "module 1: setup, first routes, mini project"
git tag -f module-01-done
```

On github.com, create a new **empty** repo (no README, no .gitignore), then:

```bash
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
git push -u origin main --tags
```

### My own notes (errors I hit and how I fixed them)

- 

**Next:** Module 2: dynamic routes, loading, errors, server vs client components.