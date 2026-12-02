# Cloudflare for Startups — application draft (Tier 3)

Draft answers for the application form. Step 1 of the form was read in a
browser on 2026-11-30 (see below); steps 2 to 4 appear only after step 1
is filled. Replace every `[CONFIRMAR]` with a verified fact, or remove
the sentence. Do not submit a claim the repository cannot back up.

## Program facts (verified 2026-11-29 on https://www.cloudflare.com/startups/)

| Item | What the page says |
|---|---|
| Tier 3 | **$10k in credits for one year**, "no minimum funding required". Criteria: bootstrapped or self-funded, under $1M raised. |
| Eligibility (all required) | Founded (incorporated) within the last 10 years; "Funded up to Series B — funded within the last 12 months"; actively building a technology product; **valid, publicly accessible website**; active on LinkedIn, X, or GitHub; first-time applicant; **for-profit business with a business email matching your domain (no personal email addresses)**. |
| Not a fit | Educational institutions, personal blogs, **consultancies, service-based agencies, MSPs, resellers**. |
| Covered by credits | Workers, Workers for Platforms, Durable Objects, Workflows, Workers KV, D1, Queues, Vectorize, R2, Pages, Images, Stream, Cache Reserve, Argo. |
| Caps / exclusions | **R2 capped at $2,500 for Tier 3** (FAQ; the services table says "up to $10,000", which is the Tier 1 cap). **Workers AI not covered for startups joining from Dec 1.** AI Gateway and Registrar not covered. |
| Included at no cost | Three enterprise domains, Pro/Business plans, DDoS/WAF, SSL, CDN/DNS, etc. |
| Other terms | A payment method on file is required; overages are billed; credits expire after 12 months, with no extension; review takes up to 48 h. |
| Apply link | The "Apply here" link (`/lp/startups`) returns **404**, but the **"Apply now!" button at the top of https://www.cloudflare.com/startups/ opens a working in-page form** (verified in a browser 2026-11-30, nothing filled or submitted). Four steps: **Company, Contact, Funding, Accelerator**. |

## The form, step 1 (Company), as seen 2026-11-30

| Field | Note on the form | Our answer |
|---|---|---|
| Company name | required | [CONFIRMAR: legal entity] |
| Website | required; "Must be a live site with your software product" | https://devarchitect-ai-nine.vercel.app (live since 2026-11-30) |
| Founded year | required; "Must be within the last 10 years (2016 to 2026)" | [CONFIRMAR] |
| Country | | Mexico |
| City | | Monterrey |
| Street address | | [CONFIRMAR] |

Steps 2 to 4 (Contact, Funding, Accelerator) only appear after step 1 is filled, so their fields were not seen. Expect the business email (Contact) and the funding amount and stage (Funding); for Accelerator, answer none unless that changes.

## Blockers before applying

1. **Business email on a company domain.** A personal address is
   explicitly not accepted. [CONFIRMAR] which domain applies (iappting's
   own, or a new DevArchitect AI domain).
2. **Public website.** Done: https://devarchitect-ai-nine.vercel.app
   (ES) and `/en/` (EN), deployed 2026-11-30 from `site/public/` to the
   founder's personal Vercel account (Hobby). A custom domain is still
   needed for blocker 1.
3. **Who applies.** iappting is a services company (software
   development, QA, automation, AI consulting), which is exactly the
   excluded category. The application is only credible if the applicant
   is the *product*. Either ask Cloudflare whether a product line inside
   a services company qualifies (see the email), or apply under a
   separate entity. [CONFIRMAR]
4. **"Funded within the last 12 months."** This is ambiguous for a
   bootstrapped company with no outside funding. Ask in the email.
5. **Incorporation date and legal entity.** [CONFIRMAR]

## Draft answers

**Company / product name:** DevArchitect AI ([CONFIRMAR: legal entity name])

**Website:** https://devarchitect-ai-nine.vercel.app ([CONFIRMAR: replace with the custom domain once it exists])
**GitHub:** https://github.com/ValadezRicardo/devarchitect-ai
**LinkedIn / X:** [CONFIRMAR]
**Location:** Monterrey, Mexico
**Founded / incorporated:** [CONFIRMAR: date and entity]
**Funding:** Bootstrapped / self-funded, $0 raised from outside investors. [CONFIRMAR]
**Team size:** [CONFIRMAR]

**What are you building? (short)**

> DevArchitect AI is an engineering-health platform for small software
> teams. An open source Go CLI scans a repository and produces a
> deterministic, explainable 0–100 score across seven categories
> (documentation, testing, DevOps, repository hygiene, security
> foundations, architecture foundations, AI readiness). Every point
> traces to a specific rule and the evidence it found. We are building a
> hosted service on Cloudflare where teams upload the sanitized report
> from their CI and track how each repository's health changes over
> time, without ever sending us their source code.

**Stage**

> Pre-revenue, working product. The open source CLI (v0.2.0, MIT) is
> released, with 17 deterministic rules, terminal and JSON reports, a
> full test suite, and CI on GitHub Actions. A local report viewer and a
> CI workflow that produces a sanitized report already exist. The
> hosted service is designed (public RFC) and not yet built. Customers:
> [CONFIRMAR, currently none]. Revenue: [CONFIRMAR, currently none].
> Pilot teams: [CONFIRMAR].

**Relationship to iappting** (include only after the eligibility answer)

> DevArchitect AI is developed by the founder of iappting, a software
> services company in Monterrey. DevArchitect AI is a separate product
> sold to many engineering teams, not a client engagement or a
> consulting deliverable. [CONFIRMAR: how it is separated: entity,
> brand, domain, accounts]

**How will you use Cloudflare?**

> The scan stays in each customer's CI. Cloudflare hosts everything
> after that:
> - **Workers:** ingest API that authenticates uploads, validates
>   sanitized JSON reports, and rejects anything containing paths or
>   file lists; plus the dashboard and its read API.
> - **R2:** one immutable object per report, as the system of record.
> - **D1:** run history index (score over time, which findings changed).
> - **Queues** (phase 2): GitHub App webhooks → PR check runs and
>   comments, with retries against GitHub's API.
> - Cloudflare DNS, SSL, WAF, and rate limiting in front of the API.
>
> Projected pilot usage (20 teams, about 450k reports/month) is roughly
> $150–250 in the first year at list prices. Credits let us run the
> pilot and grow to hundreds of teams without infrastructure being the
> constraint while we validate pricing. We do not depend on Workers AI
> or AI Gateway: scoring is deterministic by design.

**Verifiable links**

- Website: https://devarchitect-ai-nine.vercel.app (EN: https://devarchitect-ai-nine.vercel.app/en/)
- Repository: https://github.com/ValadezRicardo/devarchitect-ai
- Release v0.2.0: https://github.com/ValadezRicardo/devarchitect-ai/releases/tag/v0.2.0
- Hosted architecture (RFC-002): https://github.com/ValadezRicardo/devarchitect-ai/blob/master/docs/rfc/RFC-002-hosted-results-platform.md *(live only after it is merged)*
- Two-minute demo: https://github.com/ValadezRicardo/devarchitect-ai/blob/master/demo/README.md *(live only after it is merged)*
- Install: `go install github.com/ValadezRicardo/devarchitect-ai/cmd/devarchitect@latest` (verified working 2026-11-29)
