# Allowlist filter for a DevArchitect AI JSON report (`analyze --format json`).
#
# Produces the only shape of report that should ever leave the machine or
# CI runner that produced it (see docs/rfc/RFC-002-hosted-results-platform.md,
# "Security and Privacy"). It is an allowlist, not a deny-list: a field added
# to the report in a future version is dropped here until someone decides,
# explicitly, that it is safe to share.
#
# Dropped on purpose:
#   repository.path  - absolute path on the machine that ran the scan
#                      (can reveal usernames, client names, directory layout)
#   repository.files - the complete file tree of the analyzed repository
#
# The CLI never serializes file contents (README/ARCHITECTURE content is
# tagged json:"-" in internal/domain/repository.go), so no source code is
# present in either the full or the sanitized report.
#
# Usage: jq -f demo/sanitize.jq report.json > report.sanitized.json
{
  metadata: {
    generatedAt: .metadata.generatedAt,
    toolVersion: .metadata.toolVersion
  },
  repository: {
    name: .repository.name,
    fileCount: .repository.fileCount,
    languages: .repository.languages
  },
  summary: .summary,
  categoryScores: .categoryScores,
  # with_entries keeps an omitted "recommendation" (passed findings) omitted,
  # instead of turning it into null.
  findings: [
    .findings[] | with_entries(select(.key | IN(
      "id", "category", "title", "description", "status", "evidence",
      "recommendation", "impact", "score", "maxScore"
    )))
  ],
  recommendations: .recommendations
}
