# Syed's Job CRM — Deployment Guide

## What This Does

- **Frontend**: Interactive CRM with Kanban board, table view, and dashboard
- **Backend**: Serverless scraper that hits **250+ companies** across Ashby, Greenhouse, and Lever public APIs
- **Cron**: Auto-scrapes every day at 9am UTC via Vercel Cron
- **No API keys needed** — all ATS APIs used are public

---

## Deploy to Vercel (5 minutes)

### Step 1: Push to GitHub

```bash
cd job-crm-vercel
git init
git add .
git commit -m "Initial commit - Job CRM with ATS scraper"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/job-crm.git
git push -u origin main
```

### Step 2: Connect to Vercel

1. Go to [vercel.com](https://vercel.com) and sign in with GitHub
2. Click **"Add New Project"**
3. Import your `job-crm` repository
4. Leave all settings as default (Vercel auto-detects the config)
5. Click **Deploy**

Your CRM will be live at `https://job-crm-XXXX.vercel.app`

### Step 3: Verify Cron

Vercel Cron is configured in `vercel.json` to run `/api/scrape` daily at 9am UTC.

- On the **free tier (Hobby)**, cron runs once per day
- On the **Pro tier**, you can set it to run more frequently

Check cron status in your Vercel dashboard under **Project > Settings > Cron Jobs**.

---

## How the Scraper Works

The scraper (`/api/scrape`) does the following:

1. Hits public job board APIs for 250+ companies:
   - **Ashby**: `https://api.ashbyhq.com/posting-api/job-board/{company}`
   - **Greenhouse**: `https://boards-api.greenhouse.io/v1/boards/{company}/jobs`
   - **Lever**: `https://api.lever.co/v0/postings/{company}`

2. Filters jobs by title keywords:
   - Revenue Operations, RevOps, Strategy, Finance, FP&A, Analytics, GTM Operations, etc.

3. Filters by seniority:
   - Senior Manager, Director, Head of, VP, Principal, Lead

4. Deduplicates by URL and returns sorted results

### Adding More Companies

Edit `api/scrape.js` and add company slugs to the arrays:

```javascript
ashbyCompanies: ['new-company-slug', ...],
greenhouseCompanies: ['new-company-slug', ...],
leverCompanies: ['new-company-slug', ...],
```

The slug is the part of the URL after the domain, e.g.:
- `jobs.ashbyhq.com/stripe` → slug is `stripe`
- `boards.greenhouse.io/discord/jobs` → slug is `discord`
- `jobs.lever.co/netflix` → slug is `netflix`

---

## Manual Scrape

Click the **"Scrape Now"** button in the CRM, or hit the API directly:

```
GET https://your-app.vercel.app/api/scrape
```

---

## Custom Domain (Optional)

1. In Vercel dashboard, go to **Project > Settings > Domains**
2. Add your custom domain
3. Update DNS records as instructed

---

## File Structure

```
job-crm-vercel/
├── api/
│   └── scrape.js          # Serverless scraper function
├── public/
│   └── index.html          # CRM frontend
├── vercel.json             # Vercel config + cron schedule
├── package.json            # Dependencies
└── DEPLOY.md               # This file
```
