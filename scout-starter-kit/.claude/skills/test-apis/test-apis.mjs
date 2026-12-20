// Calls each Scout API once and prints the facts that matter for docs/api-tests.md.
//
//   npm run test:apis                  every read-only check
//   npm run test:apis -- hunter serpapi  only the named checks
//   npm run test:send -- telegram      sends one real message to YOU (telegram, whatsapp or resend)
//
// It never prints a key, and it prints field names and counts instead of people's details.

const env = (name) => (process.env[name] || "").trim();

const secretNames = [
  "ANTHROPIC_API_KEY",
  "SUPABASE_SECRET_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SERPAPI_API_KEY",
  "FIRECRAWL_API_KEY",
  "HUNTER_API_KEY",
  "ZEROBOUNCE_API_KEY",
  "GOOGLE_PAGESPEED_API_KEY",
  "FREELANCER_OAUTH_TOKEN",
  "TELEGRAM_BOT_TOKEN",
  "TWILIO_ACCOUNT_SID",
  "TWILIO_AUTH_TOKEN",
  "RESEND_API_KEY",
];

function redact(text) {
  let safe = String(text);
  for (const name of secretNames) {
    const value = env(name);
    if (value.length >= 6) {
      safe = safe
        .replaceAll(value, `[${name}]`)
        .replaceAll(encodeURIComponent(value), `[${name}]`);
    }
  }
  return safe;
}

async function request(url, options = {}, timeoutMs = 60_000) {
  const started = Date.now();
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await response.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    // Some services answer errors with plain text.
  }
  const result = { status: response.status, ms: Date.now() - started, body };
  if (!response.ok) {
    throw new Error(
      `HTTP ${response.status}: ${text.replace(/\s+/g, " ").slice(0, 300)}`,
    );
  }
  return result;
}

const query = (url, params) => `${url}?${new URLSearchParams(params)}`;
const keysOf = (value) =>
  value && typeof value === "object" ? Object.keys(value).join(", ") : "none";
const twilioAuth = () =>
  "Basic " +
  Buffer.from(
    `${env("TWILIO_ACCOUNT_SID")}:${env("TWILIO_AUTH_TOKEN")}`,
  ).toString("base64");
const twilioUrl = () =>
  `https://api.twilio.com/2010-04-01/Accounts/${env("TWILIO_ACCOUNT_SID")}`;

const checks = {
  freelancer: {
    needs: [],
    cost: "free",
    async run() {
      const token = env("FREELANCER_OAUTH_TOKEN");
      const r = await request(
        query("https://www.freelancer.com/api/projects/0.1/projects/active/", {
          query: "automation",
          limit: "5",
          full_description: "true",
          job_details: "true",
          sort_field: "time_updated",
        }),
        token ? { headers: { "freelancer-oauth-v1": token } } : {},
      );
      const projects = r.body.result.projects;
      const first = projects[0] || {};
      return {
        ...r,
        facts: {
          "token used": Boolean(token),
          projects: projects.length,
          "owner_id present": projects.some(
            (p) => p.owner_id !== null && p.owner_id !== undefined,
          ),
          "budget fields": keysOf(first.budget),
          "time_submitted (Unix seconds)": first.time_submitted,
          "full description present": Boolean(first.description),
        },
      };
    },
  },

  serpapi: {
    needs: ["SERPAPI_API_KEY"],
    cost: "2 searches",
    async run() {
      const key = env("SERPAPI_API_KEY");
      const maps = await request(
        query("https://serpapi.com/search.json", {
          engine: "google_maps",
          type: "search",
          q: "dental clinics in Dubai",
          hl: "en",
          api_key: key,
        }),
      );
      const places = maps.body.local_results || [];
      const reddit = await request(
        query("https://serpapi.com/search.json", {
          engine: "google",
          q: 'site:reddit.com "looking for" (automation OR chatbot OR "AI agent")',
          tbs: "qdr:w",
          hl: "en",
          api_key: key,
        }),
      );
      const posts = reddit.body.organic_results || [];
      const have = (field) =>
        `${places.filter((p) => p[field]).length} of ${places.length}`;
      return {
        ...maps,
        facts: {
          "Maps error field": maps.body.error || "none",
          "Maps results": places.length,
          "with place_id": have("place_id"),
          "with website": have("website"),
          "with phone": have("phone"),
          "Maps next page": Boolean(maps.body.serpapi_pagination?.next),
          "Reddit error field": reddit.body.error || "none",
          "Reddit results this week": posts.length,
          "Reddit links that are posts": posts.filter((p) =>
            /\/comments\//.test(p.link || ""),
          ).length,
          "Reddit results with a date": posts.filter((p) => p.date).length,
        },
      };
    },
  },

  firecrawl: {
    needs: ["FIRECRAWL_API_KEY"],
    cost: "1 page scrape",
    async run() {
      const r = await request("https://api.firecrawl.dev/v2/scrape", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env("FIRECRAWL_API_KEY")}`,
        },
        body: JSON.stringify({
          url: "https://example.com",
          formats: ["markdown", "links"],
        }),
      });
      return {
        ...r,
        facts: {
          success: r.body.success,
          "data fields": keysOf(r.body.data),
          "page status": r.body.data?.metadata?.statusCode,
          "markdown length": r.body.data?.markdown?.length,
        },
      };
    },
  },

  hunter: {
    needs: ["HUNTER_API_KEY"],
    cost: "may use 1 search credit",
    async run() {
      const headers = { "X-API-KEY": env("HUNTER_API_KEY") };
      const r = await request(
        query("https://api.hunter.io/v2/domain-search", {
          domain: "hunter.io",
          limit: "5",
        }),
        { headers },
      );
      const emails = r.body.data.emails;
      return {
        ...r,
        facts: {
          emails: emails.length,
          "email fields": keysOf(emails[0]),
          "verification statuses": [
            ...new Set(emails.map((e) => e.verification?.status || "none")),
          ].join(", "),
          "emails with sources": emails.filter((e) => e.sources?.length).length,
        },
      };
    },
  },

  zerobounce: {
    needs: ["ZEROBOUNCE_API_KEY"],
    cost: "free (sandbox addresses)",
    async run() {
      const facts = {};
      let last;
      for (const name of [
        "valid",
        "invalid",
        "catch_all",
        "unknown",
        "role_based",
      ]) {
        last = await request(
          query("https://api.zerobounce.net/v2/validate", {
            api_key: env("ZEROBOUNCE_API_KEY"),
            email: `${name}@example.com`,
          }),
        );
        facts[name] =
          last.body.error ||
          `${last.body.status} / ${last.body.sub_status || "-"}`;
      }
      return { ...last, facts };
    },
  },

  pagespeed: {
    needs: ["GOOGLE_PAGESPEED_API_KEY"],
    cost: "free",
    async run() {
      const r = await request(
        query("https://www.googleapis.com/pagespeedonline/v5/runPagespeed", {
          url: "https://example.com",
          strategy: "mobile",
          category: "performance",
          key: env("GOOGLE_PAGESPEED_API_KEY"),
        }),
        {},
        120_000,
      );
      return {
        ...r,
        facts: {
          "score (0 to 1)":
            r.body.lighthouseResult?.categories?.performance?.score,
          "final URL": r.body.lighthouseResult?.finalUrl,
          "runtime error":
            r.body.lighthouseResult?.runtimeError?.code || "none",
        },
      };
    },
  },

  claude: {
    needs: ["ANTHROPIC_API_KEY"],
    cost: "free (model lookup)",
    async run() {
      const { default: Anthropic } = await import("@anthropic-ai/sdk");
      const started = Date.now();
      const model = await new Anthropic().models.retrieve("claude-opus-5-5");
      return {
        status: 200,
        ms: Date.now() - started,
        facts: {
          model: model.id,
          "max input tokens": model.max_input_tokens,
          "max output tokens": model.max_tokens,
        },
      };
    },
  },

  supabase: {
    needs: [
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      "SUPABASE_SECRET_KEY",
    ],
    cost: "free",
    async run() {
      const base = env("NEXT_PUBLIC_SUPABASE_URL").replace(/\/$/, "");
      const r = await request(`${base}/auth/v1/settings`, {
        headers: { apikey: env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") },
      });
      const admin = await request(`${base}/rest/v1/`, {
        headers: { apikey: env("SUPABASE_SECRET_KEY") },
      });
      return {
        ...r,
        facts: {
          "publishable key works": true,
          "secret key works": admin.status === 200,
          "public sign-up disabled (should be true)": r.body.disable_signup,
        },
      };
    },
  },

  telegram: {
    needs: ["TELEGRAM_BOT_TOKEN"],
    cost: "free, sends nothing",
    async run() {
      const r = await request(
        `https://api.telegram.org/bot${env("TELEGRAM_BOT_TOKEN")}/getMe`,
      );
      return {
        ...r,
        facts: { ok: r.body.ok, "bot username": r.body.result?.username },
      };
    },
    sendNeeds: ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"],
    async send() {
      const r = await request(
        `https://api.telegram.org/bot${env("TELEGRAM_BOT_TOKEN")}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: env("TELEGRAM_CHAT_ID"),
            text: "Scout test message",
          }),
        },
      );
      return { ...r, facts: { ok: r.body.ok } };
    },
  },

  whatsapp: {
    needs: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN"],
    cost: "free, sends nothing",
    async run() {
      const r = await request(`${twilioUrl()}.json`, {
        headers: { Authorization: twilioAuth() },
      });
      return {
        ...r,
        facts: { "account status": r.body.status, "account type": r.body.type },
      };
    },
    sendNeeds: [
      "TWILIO_ACCOUNT_SID",
      "TWILIO_AUTH_TOKEN",
      "TWILIO_WHATSAPP_FROM",
      "ALERT_WHATSAPP_TO",
    ],
    async send() {
      const address = (value) =>
        value.startsWith("whatsapp:") ? value : `whatsapp:${value}`;
      const r = await request(`${twilioUrl()}/Messages.json`, {
        method: "POST",
        headers: { Authorization: twilioAuth() },
        body: new URLSearchParams({
          From: address(env("TWILIO_WHATSAPP_FROM")),
          To: address(env("ALERT_WHATSAPP_TO")),
          Body: "Scout test message",
        }),
      });
      return {
        ...r,
        facts: {
          "first status": r.body.status,
          note: "queued is not delivered: check your phone",
        },
      };
    },
  },

  resend: {
    needs: ["RESEND_API_KEY"],
    cost: "free, sends nothing",
    async run() {
      const r = await request("https://api.resend.com/domains", {
        headers: {
          Authorization: `Bearer ${env("RESEND_API_KEY")}`,
          "User-Agent": "scout-app/1.0",
        },
      });
      const domains = r.body.data || [];
      return {
        ...r,
        facts: {
          domains: domains.length,
          "verified domains": domains.filter((d) => d.status === "verified")
            .length,
        },
      };
    },
    sendNeeds: ["RESEND_API_KEY", "RESEND_FROM_EMAIL", "RESEND_TEST_TO"],
    async send() {
      const r = await request("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env("RESEND_API_KEY")}`,
          "Content-Type": "application/json",
          "User-Agent": "scout-app/1.0",
        },
        body: JSON.stringify({
          from: env("RESEND_FROM_EMAIL"),
          to: env("RESEND_TEST_TO"),
          subject: "Scout test email",
          text: "Scout can send email.",
        }),
      });
      return { ...r, facts: { "email id returned": Boolean(r.body.id) } };
    },
  },
};

const args = process.argv.slice(2);
const sending = args.includes("--send");
const names = args.filter((arg) => !arg.startsWith("--"));
const unknown = names.filter((name) => !checks[name]);

if (unknown.length) {
  console.error(
    `Unknown API: ${unknown.join(", ")}. Choose from: ${Object.keys(checks).join(", ")}`,
  );
  process.exit(1);
}
// Sending must go through "npm run test:send", because Claude has to ask before it runs that.
if (sending && process.env.npm_lifecycle_event !== "test:send") {
  console.error("To send a real message, use: npm run test:send -- telegram");
  process.exit(1);
}
if (sending && !names.some((name) => checks[name].send)) {
  console.error(
    "Name what to send: telegram, whatsapp or resend. Example: npm run test:send -- telegram",
  );
  process.exit(1);
}

const counts = { PASS: 0, FAIL: 0, SKIP: 0 };
const report = (state, name, detail) => {
  counts[state] += 1;
  console.log(redact(`\n${state}  ${name}  ${detail}`));
};

for (const name of names.length ? names : Object.keys(checks)) {
  const check = checks[name];
  if (sending && !check.send) {
    report("SKIP", name, "has nothing to send");
    continue;
  }
  const missing = (sending ? check.sendNeeds : check.needs).filter(
    (key) => !env(key),
  );
  if (missing.length) {
    report("SKIP", name, `missing ${missing.join(", ")} in .env.local`);
    continue;
  }
  try {
    const result = await (sending ? check.send() : check.run());
    report(
      "PASS",
      name,
      `HTTP ${result.status}, ${result.ms} ms, cost: ${sending ? "1 message" : check.cost}`,
    );
    for (const [label, value] of Object.entries(result.facts)) {
      console.log(redact(`      ${label}: ${value}`));
    }
  } catch (error) {
    report(
      "FAIL",
      name,
      error instanceof Error ? error.message : String(error),
    );
  }
}

console.log(
  `\n${counts.PASS} passed, ${counts.FAIL} failed, ${counts.SKIP} skipped (${new Date().toISOString()})`,
);
process.exitCode = counts.FAIL ? 1 : 0;
