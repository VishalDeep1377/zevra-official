# ZEVRA — Deployment & Git Operations Guide

## 1. Preparing and Pushing to GitHub

### Step 1: Initialize / Verify Git Configuration
Ensure you have committed your local changes:
```bash
git add .
git commit -m "feat: complete visual redesign, WebGL shader cards, rising lines, and documentation"
```

### Step 2: Connect to Remote Repository
If your remote is not yet configured:
```bash
git remote add origin https://github.com/<YOUR_USERNAME>/zevra-website.git
git branch -M main
git push -u origin main
```

---

## 2. Deploying to Vercel (Recommended)

Next.js is built by Vercel, making it the most seamless zero-config deployment target.

### Quick Deploy Steps:
1. Go to [vercel.com](https://vercel.com) and log in with GitHub.
2. Click **"Add New..."** → **"Project"**.
3. Import your `zevra-website` repository.
4. Set the Environment Variables:
   - `NEXT_PUBLIC_SITE_URL`: `https://your-domain.com` (or Vercel preview domain)
   - `NEXT_PUBLIC_JOIN_ENDPOINT`: *(Optional)* Your API webhook for membership submissions.
5. Click **Deploy**.

Vercel will automatically read `vercel.json` and configure production security headers and static asset caching.

---

## 3. Deploying to Netlify

1. Connect your repository to Netlify.
2. Build Settings:
   - **Build command**: `npm run build`
   - **Publish directory**: `.next`
3. Install `@netlify/plugin-nextjs` if prompted.

---

## 4. Environment Variables Checklist

| Variable | Required | Description | Example |
|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Recommended | Canonical domain used for SEO and OpenGraph preview cards. | `https://zevra.club` |
| `NEXT_PUBLIC_JOIN_ENDPOINT` | Optional | Webhook/API endpoint receiving student membership submissions. | `https://api.zevra.club/v1/join` |
