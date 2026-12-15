# Module 1: Setup, Git, Project Tour, First Pages

**Stack:** Next.js 16 (App Router), TypeScript, Tailwind CSS, npm
**Tools:** Node v26.13.0, npm 11.20.0, VS Code 1.150.0

## Goal

Set up a Git repo, create a Next.js app in `practice/`, build my first routes, and push everything to GitHub.

## Repo structure

```
nextjs-fullstack/
├── README.md
├── .gitignore
├── notes/
│   └── module-01.md
├── practice/        (Next.js app)
└── projects/        (capstones, later)
```

## Commands I used

| Command | What it does |
|---|---|
| `git init` | starts tracking the folder with Git |
| `git branch -M main` | names the main branch `main` |
| `npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm` | creates the app in the current folder |
| `npm run dev` | starts the dev server on http://localhost:3000 |
| `git tag module-01-done` | marks the end of this module |
| `git push -u origin main --tags` | pushes the code and the tags to GitHub |

## Generated files

| File | Purpose |
|---|---|
| `src/app/page.tsx` | home page, URL `/` |
| `src/app/layout.tsx` | root layout, the only file with `<html>` and `<body>` |
| `src/app/globals.css` | global styles, including Tailwind |
| `public/` | static files such as images |
| `next.config.ts` | Next.js settings |
| `package.json` | scripts and dependencies |
| `tsconfig.json` | TypeScript settings, including the `@/` alias |

## What I learned

- **The folder is the route.** `app/module-01/about/page.tsx` becomes `/module-01/about`. There is no route table.
- **`page.tsx`** makes a folder visitable. Its default export is the page component.
- **`layout.tsx`** wraps all pages in its folder and subfolders. `{children}` is where the current page appears.
- **`<Link>`** navigates inside the app without a full reload and preloads pages.
- **Server components by default.** None of my files has `use client`, so they all run on the server. (Module 2 explains this.)
- **Only the root layout** has `<html>` and `<body>`.

## Same as React, and new

- **Same:** components, JSX, props, `className`.
- **New:** no `<Route>`. The file structure is the router.
- **New:** layouts that stay in place while navigating.

## In Express, you would...

```js
app.get("/module-01", (req, res) => res.send("<h1>Hello</h1>"));
app.get("/module-01/about", (req, res) => res.send("<h1>About</h1>"));
```

- **Express:** routes are written in code, and I build the HTML myself.
- **Next.js:** a folder with `page.tsx` is the route, and the page is a React component.
- **Why they differ:** tying URLs to files lets Next.js optimize (preloading, code splitting).
- **When each is better:** Express for a pure API I fully control. Next.js for pages and an API together.

## Other ways

- **Arrow function component:** `const AboutPage = () => <h1>About page</h1>; export default AboutPage;` is shorter for tiny components. I prefer the function declaration because the Next.js docs use it.
- **`<a>` instead of `<Link>`:** works, but reloads the whole page and loses preloading. Use `<Link>` for internal links and `<a>` for outside sites.

## Common mistakes

- 404 on a page: the file must be named exactly `page.tsx`.
- "Port 3000 is in use": another dev server is running.
- `create-next-app` fails: the folder must be empty first.
- `<html>` in a nested layout: only the root layout has it.

## Mini project: About me

- `/module-01/me`: name and short bio
- `/module-01/skills`: list of skills
- links between all pages, including back to `/module-01`
- Tailwind styling

Commit message: `module 1: mini project - about me`

## Quiz answers

1. Which file turns a folder into a visitable URL? **`page.tsx`**
2. What is `{children}` in a layout? **The page (or nested layout) being shown inside it.**
3. Why `<Link>` instead of `<a>`? **No full reload, plus preloading.**
4. Where does `<html>` appear? **Only in the root layout.** Nested layouts sit inside it.
5. How is this different from Express? **Express lists routes in code. Next.js uses folders and files as routes.**

## My own notes (errors I hit and how I fixed them)

- 

## Next: Module 2

Dynamic routes (`[id]`), `loading.tsx`, `error.tsx`, `not-found.tsx`, then server vs client components.