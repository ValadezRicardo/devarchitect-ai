# Renders a sanitized DevArchitect AI report as a GitHub Actions job summary
# (Markdown). Used by .github/workflows/devarchitect-report.yml.
# Usage: jq -r -f demo/ci-summary.jq report.sanitized.json
"## DevArchitect AI — Overall Score: \(.summary.overallScore)/100",
"",
"\(.summary.earnedPoints) of \(.summary.applicablePoints) applicable points earned · DevArchitect AI \(.metadata.toolVersion)",
"",
"| Category | Score | Points |",
"|---|---:|---:|",
(.categoryScores[] | "| \(.category) | \(.percentage)/100 | \(.score)/\(.maxScore) |"),
"",
"### Failed rules",
"",
(.findings[] | select(.status == "failed") | "- **\(.id)** \(.title) (\(.impact) impact) — \(.evidence)"),
"",
"_Informational only: this job never fails the build. The sanitized report (no absolute path, no file list) is attached as the `devarchitect-report` artifact._"
