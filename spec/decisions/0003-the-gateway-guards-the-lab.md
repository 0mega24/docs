# 0003: The gateway guards `/lab/` by the address of the connection

2026-12-26, accepted.

The lab part must not reach an outsider, and its names must not be in this repo.

- The gateway decides by the address of the connection. No header counts, because a visitor can write any header.
- The lab files are on a second port. A wrong rule on the public port has nothing to show.
- The names of lab projects are in the private config of the server.
- A script never hides lab data: the page asks for `/lab/`, and an outsider gets a refusal.

An address says where a visitor is, not who. A login on `/lab/` can come on top later.
