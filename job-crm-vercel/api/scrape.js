// Vercel Serverless Function — ATS Job Scraper
// Hits public APIs for Ashby, Greenhouse, Lever, and filters for RevOps/Strategy/Finance/Analytics roles
// Runs on Vercel Cron daily at 9am UTC, or on-demand via GET /api/scrape

const https = require('https');

// ============================================================
// CONFIG — Add/remove companies and keywords here
// ============================================================
const CONFIG = {
  // Title keywords to match (case-insensitive)
  titleKeywords: [
    'revenue operations', 'revops', 'rev ops',
    'strategy', 'strategic operations', 'gtm operations', 'go-to-market',
    'finance', 'fp&a', 'financial planning',
    'analytics', 'business intelligence', 'data analytics',
    'sales operations', 'business operations',
  ],

  // Seniority keywords — job must match at least one
  seniorityKeywords: [
    'senior manager', 'sr. manager', 'sr manager',
    'director', 'head of', 'vp', 'vice president',
    'principal', 'lead', 'manager'
  ],

  // Negative keywords to exclude
  excludeKeywords: [
    'intern', 'internship', 'junior', 'associate', 'entry level',
    'coordinator', 'assistant', 'clerk'
  ],

  // ============================================================
  // ATS COMPANY LISTS — These are the company slugs/IDs for each platform
  // Add more companies as you discover them!
  // ============================================================

  // Ashby: uses company slug from jobs.ashbyhq.com/{slug}
  ashbyCompanies: [
    'moego', 'wrapbook', 'mural', 'method', 'rasa', 'skimmer',
    'openrouter', 'percona', 'hackerone', 'vanta', 'Rox-Data-Corp',
    'coinbase', 'notion', 'figma', 'stripe', 'retool', 'vercel',
    'clerk', 'resend', 'linear', 'raycast', 'posthog', 'supabase',
    'cal', 'dbt-labs', 'airbyte', 'snyk', 'samsara', 'gusto',
    'plaid', 'ramp', 'brex', 'anduril', 'scale', 'anthropic',
    'cohere', 'mistral', 'perplexity-ai', 'runway', 'midjourney',
    'stability-ai', 'jasper-ai', 'copy-ai', 'grammarly',
    'lattice', 'rippling', 'deel', 'remote', 'oyster-hr',
    'amplitude', 'mixpanel', 'segment', 'twilio', 'sendgrid',
    'datadog', 'grafana', 'elastic', 'confluent', 'mongodb',
    'cockroach-labs', 'planetscale', 'neon', 'timescale',
    'fly-io', 'render', 'railway', 'netlify', 'cloudflare',
    'fastly', 'akamai', 'zscaler', 'crowdstrike', 'paloaltonetworks',
    'okta', 'auth0', '1password', 'bitwarden', 'hashicorp',
    'gitlab', 'github', 'atlassian', 'asana', 'monday',
    'clickup', 'smartsheet', 'airtable', 'coda', 'pitch',
    'loom', 'calendly', 'gong', 'chorus-ai', 'outreach',
    'salesloft', 'apollo-io', 'clearbit', 'zoominfo',
    'hubspot', 'salesforce', 'freshworks', 'zendesk',
    'intercom', 'drift', 'crisp', 'front', 'missive',
  ],

  // Greenhouse: uses company slug from boards-api.greenhouse.io/v1/boards/{slug}/jobs
  greenhouseCompanies: [
    'commerceiq', 'netlify', 'enformion', 'dashlane', 'cbinsights',
    'ionq', 'dnsfilter', 'revopsforce', 'coast',
    'discord', 'duolingo', 'reddit', 'spotify', 'pinterest',
    'lyft', 'uber', 'doordash', 'instacart', 'gopuff',
    'airbnb', 'vrbo', 'expedia', 'tripadvisor',
    'square', 'toast', 'clover', 'lightspeed',
    'shopify', 'bigcommerce', 'wix', 'squarespace',
    'canva', 'adobe', 'autodesk', 'unity',
    'palantir', 'snowflake', 'databricks', 'fivetran',
    'thoughtspot', 'looker', 'tableau', 'domo',
    'docusign', 'dropbox', 'box', 'zoom',
    'twitch', 'roblox', 'epicgames',
    'robinhood', 'chime', 'sofi', 'affirm',
    'klarna', 'afterpay', 'marqeta', 'checkout',
    'navan', 'expensify', 'bill', 'avalara',
    'procore', 'buildertrend', 'plangrid',
    'veeva', 'certara', 'benchling', 'tempus',
    'flatiron', 'noom', 'hims', 'ro',
    'coursera', 'udemy', 'masterclass',
  ],

  // Lever: uses company slug from api.lever.co/v0/postings/{slug}
  leverCompanies: [
    '1password', 'jobgether', 'stackadapt', 'panopto', 'curri',
    'superside', 'kpaonline', 'gohighlevel', 'hevodata',
    'netflix', 'stripe', 'coinbase',
    'airtable', 'coda', 'notion',
    'amplitude', 'braze', 'iterable', 'customer-io',
    'segment', 'heap', 'fullstory', 'hotjar',
    'gong', 'chorus', 'outreach', 'salesloft',
    'drift', 'intercom', 'zendesk', 'freshworks',
    'lever', 'greenhouse', 'ashby', 'gem',
    'lattice', 'culture-amp', 'betterworks', '15five',
    'gusto', 'justworks', 'trinet', 'paychex',
    'vanta', 'drata', 'secureframe', 'launchdarkly',
    'split', 'optimizely', 'contentful', 'sanity',
    'vercel', 'netlify', 'render', 'fly',
    'sentry', 'lightstep', 'honeycomb',
    'pagerduty', 'firehydrant', 'incident-io',
    'linear', 'shortcut', 'clubhouse', 'pivotal',
    'miro', 'figma', 'sketch', 'invision',
    'loom', 'mmhmm', 'around', 'gather',
    'calendly', 'savvycal', 'reclaim',
    'mercury', 'ramp', 'brex', 'divvy',
  ],
};

// ============================================================
// FETCHER HELPERS
// ============================================================

function fetch(url) {
  return new Promise((resolve, reject) => {
    const proto = url.startsWith('https') ? https : require('http');
    proto.get(url, { headers: { 'User-Agent': 'JobCRM/1.0', 'Accept': 'application/json' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return fetch(res.headers.location).then(resolve).catch(reject);
      }
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch(e) { resolve(null); }
      });
    }).on('error', () => resolve(null));
  });
}

function matchesJob(title) {
  const t = title.toLowerCase();
  const hasKeyword = CONFIG.titleKeywords.some(k => t.includes(k));
  const hasSeniority = CONFIG.seniorityKeywords.some(k => t.includes(k));
  const hasExclude = CONFIG.excludeKeywords.some(k => t.includes(k));
  return hasKeyword && hasSeniority && !hasExclude;
}

function categorize(title) {
  const t = title.toLowerCase();
  if (t.includes('analytics') || t.includes('data') || t.includes('intelligence') || t.includes('insights')) return 'Analytics';
  if (t.includes('finance') || t.includes('fp&a') || t.includes('financial')) return 'Finance';
  if (t.includes('strategy') || t.includes('strategic')) return 'Strategy';
  if (t.includes('gtm') || t.includes('go-to-market')) return 'GTM Ops';
  return 'RevOps';
}

// ============================================================
// ATS SCRAPERS
// ============================================================

async function scrapeAshby(company) {
  try {
    const data = await fetch(`https://api.ashbyhq.com/posting-api/job-board/${company}`);
    if (!data || !data.jobs) return [];
    return data.jobs
      .filter(j => matchesJob(j.title))
      .map(j => ({
        title: j.title,
        company: data.organizationName || company,
        url: `https://jobs.ashbyhq.com/${company}/${j.id}`,
        location: j.location || (j.isRemote ? 'Remote' : 'Unknown'),
        source: 'Ashby',
        category: categorize(j.title),
        salary: j.compensationTierSummary || '',
        department: j.department || '',
        postedAt: j.publishedAt || '',
      }));
  } catch(e) { return []; }
}

async function scrapeGreenhouse(company) {
  try {
    const data = await fetch(`https://boards-api.greenhouse.io/v1/boards/${company}/jobs`);
    if (!data || !data.jobs) return [];
    return data.jobs
      .filter(j => matchesJob(j.title))
      .map(j => ({
        title: j.title,
        company: company.charAt(0).toUpperCase() + company.slice(1),
        url: j.absolute_url || `https://boards.greenhouse.io/${company}/jobs/${j.id}`,
        location: j.location ? j.location.name : 'Unknown',
        source: 'Greenhouse',
        category: categorize(j.title),
        salary: '',
        department: j.departments && j.departments[0] ? j.departments[0].name : '',
        postedAt: j.updated_at || '',
      }));
  } catch(e) { return []; }
}

async function scrapeLever(company) {
  try {
    const data = await fetch(`https://api.lever.co/v0/postings/${company}?mode=json`);
    if (!data || !Array.isArray(data)) return [];
    return data
      .filter(j => matchesJob(j.text))
      .map(j => ({
        title: j.text,
        company: company.charAt(0).toUpperCase() + company.slice(1),
        url: j.hostedUrl || j.applyUrl || '',
        location: j.categories && j.categories.location ? j.categories.location : 'Unknown',
        source: 'Lever',
        category: categorize(j.text),
        salary: j.salaryRange ? `${j.salaryRange.min || ''}-${j.salaryRange.max || ''}` : '',
        department: j.categories && j.categories.department ? j.categories.department : '',
        postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : '',
      }));
  } catch(e) { return []; }
}

// ============================================================
// MAIN HANDLER
// ============================================================

module.exports = async (req, res) => {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=7200');

  if (req.method === 'OPTIONS') return res.status(200).end();

  console.log(`[JobCRM Scraper] Starting scrape at ${new Date().toISOString()}`);

  const allJobs = [];
  const errors = [];

  // Scrape all platforms in parallel with batching to avoid rate limits
  const batchSize = 15;

  // --- ASHBY ---
  for (let i = 0; i < CONFIG.ashbyCompanies.length; i += batchSize) {
    const batch = CONFIG.ashbyCompanies.slice(i, i + batchSize);
    const results = await Promise.allSettled(batch.map(c => scrapeAshby(c)));
    results.forEach((r, idx) => {
      if (r.status === 'fulfilled') allJobs.push(...r.value);
      else errors.push(`Ashby/${batch[idx]}: ${r.reason}`);
    });
  }

  // --- GREENHOUSE ---
  for (let i = 0; i < CONFIG.greenhouseCompanies.length; i += batchSize) {
    const batch = CONFIG.greenhouseCompanies.slice(i, i + batchSize);
    const results = await Promise.allSettled(batch.map(c => scrapeGreenhouse(c)));
    results.forEach((r, idx) => {
      if (r.status === 'fulfilled') allJobs.push(...r.value);
      else errors.push(`Greenhouse/${batch[idx]}: ${r.reason}`);
    });
  }

  // --- LEVER ---
  for (let i = 0; i < CONFIG.leverCompanies.length; i += batchSize) {
    const batch = CONFIG.leverCompanies.slice(i, i + batchSize);
    const results = await Promise.allSettled(batch.map(c => scrapeLever(c)));
    results.forEach((r, idx) => {
      if (r.status === 'fulfilled') allJobs.push(...r.value);
      else errors.push(`Lever/${batch[idx]}: ${r.reason}`);
    });
  }

  // Deduplicate by URL
  const seen = new Set();
  const unique = allJobs.filter(j => {
    const key = j.url.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Sort by posted date (newest first), then by company
  unique.sort((a, b) => {
    if (b.postedAt && a.postedAt) return new Date(b.postedAt) - new Date(a.postedAt);
    return a.company.localeCompare(b.company);
  });

  console.log(`[JobCRM Scraper] Found ${unique.length} matching jobs across ${CONFIG.ashbyCompanies.length + CONFIG.greenhouseCompanies.length + CONFIG.leverCompanies.length} companies`);

  return res.status(200).json({
    success: true,
    scrapedAt: new Date().toISOString(),
    totalCompaniesScraped: CONFIG.ashbyCompanies.length + CONFIG.greenhouseCompanies.length + CONFIG.leverCompanies.length,
    totalJobsFound: unique.length,
    jobs: unique,
    errors: errors.length > 0 ? errors.slice(0, 10) : [],
  });
};
