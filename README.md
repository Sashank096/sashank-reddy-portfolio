# Sashank Reddy Sathi — Portfolio

Next.js 15 (App Router) + TypeScript. The homepage leads with About, followed by horizontally scrollable project cards and a certificate gallery, with persistent dark/light themes, global search, project filters, and a contact form.

## Run locally
```bash
npm install
npm run dev                  # http://localhost:3000 (local machine only)
```

### Update portfolio content locally
Open [http://localhost:3000/studio](http://localhost:3000/studio) while the local server is running. The first visit lets you create a private email/password login; choose a password with at least 12 characters. The account is stored locally in `.studio-auth.json` (ignored by Git), and the studio is disabled outside development.

The studio edits your profile, projects, postcard albums, full-length certificate images, and coding-platform usernames, and saves uploaded JPEG, PNG, or WebP images under `public/images/`. Use **Save changes**, review the changed files, then commit, push, and deploy them through the usual Git workflow. The deployed portfolio receives the content and images, but does not expose the studio or its write APIs. LeetCode and CodeChef stats, HackerRank badge details, and GitHub project stars are loaded from public profile services and may be temporarily unavailable.

## Contact form → your inbox (Resend, free)
1. Sign up at https://resend.com using **sathisashankreddy@gmail.com** (the free test sender only delivers to your own sign-up email).
2. Create an API key.
3. For local testing, copy `.env.example` to `.env.local` and replace `RESEND_API_KEY` with your real key. Never commit `.env.local`.
4. On Vercel: Project → Settings → Environment Variables, add
   - `RESEND_API_KEY` = your key
   - `CONTACT_TO_EMAIL` = sathisashankreddy@gmail.com
   - `RESEND_FROM_EMAIL` = `Portfolio <onboarding@resend.dev>` for the Resend test sender, or a sender address on a domain verified with Resend
5. Redeploy. Replies go to the visitor because their email is set as Reply-To.

## Deploy
Push to GitHub → import the repo on Vercel → add the two variables → Deploy.

## Edit your content
| What | File |
| --- | --- |
| Name, bio, email, phone, links | `data/site.ts` |
| Projects (GitHub/live links, tags) | `data/projects.ts` |
| Skills | `data/skills.ts` |
| Education and internship | `data/experience.ts` |
| Certificates, coding-platform usernames, and certificate images | `data/portfolio-extras.json` (or Portfolio Studio) |
| Profile photo | `public/images/profile.jpg` |
| Optional hero cutout | `public/images/hero-cutout.png` (transparent PNG, about 900×1100 px) |
| Optional ID-card portrait | `public/images/id-card.jpg` (portrait JPG, about 700×900 px) |
| Optional social preview | `public/images/og.png` (1200×630 px) |
| Project cover images | `public/images/projects/` (replace with real screenshots, same file names) |
| Resume | `public/resume.pdf` |
| Memoji expressions | `public/images/memoji/default.png`, `thinking.png`, `projects.png`, `skills.png`, `fun.png`, `contact.png` |
| Postcard photos | Add images under `public/images/postcards/` and set their paths in `data/postcards.ts` |

The hero, ID card, and social preview images are optional. The portfolio falls back to the profile
photo and omits the social image when those files are not present.
