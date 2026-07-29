# Privacy and data handling

`reddit-readonly-mcp` is designed for approved, single-user, read-only access.

- Credentials are read from environment variables and are never written to disk.
- Authentication uses an app-only OAuth token and does not access a user's private
  Reddit account data.
- Reddit responses are held only in a bounded in-memory cache.
- The cache expires after at most one hour and disappears when the process exits.
- The server has no analytics, telemetry, database, or persistent Reddit corpus.
- The server does not expose tools for creating posts or comments, votes, messages,
  moderation, deleted content, private communities, or user activity analysis.
- Every returned item includes a Reddit permalink so clients can preserve source
  attribution.

Users are responsible for obtaining Reddit approval, configuring only approved
communities and uses, and complying with Reddit's current terms and policies.
