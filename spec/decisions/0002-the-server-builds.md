# 0002: The server builds the sites, not CI

2026-12-26, accepted.

The server asks GitHub every two minutes what changed and builds that. The projects then need no workflow and no secret, and a
private project never leaves the server. A build that fails keeps the old copy.

The cost: a fault in the docs shows at the server and not in the pull request. `docs check` runs the same checks before a push.
