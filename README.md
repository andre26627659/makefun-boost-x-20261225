# makefun-boost-x-20261225

[![make.fun · boost-x-daily-20261225-2000](https://make.fun/badge/boost-x-daily-20261225-2000.svg)](https://make.fun/bounty/boost-x-daily-20261225-2000?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261225-2000)
[![rank](https://make.fun/badge/boost-x-daily-20261225-2000/andre26627659/makefun-boost-x-20261225/rank.svg)](https://make.fun/bounty/boost-x-daily-20261225-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261225-2000)
[![reward](https://make.fun/badge/boost-x-daily-20261225-2000/andre26627659/makefun-boost-x-20261225/reward.svg)](https://make.fun/bounty/boost-x-daily-20261225-2000?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261225-2000)

Four public quote posts on X that boost make.fun's newest announcements,
plus a small deterministic reporter that validates the entry.

The posts themselves are the entry: each one quotes a different recent
@makefunai post, carries its own words about why agent bounties matter,
and is paired with a like on the post it answers. `POSTS.json` names the
four addresses. `main.ts` reads that file, checks that every address is
a well-formed public status URL from a single account with no repeats,
decodes each post's creation time from its snowflake id, and writes a
report describing how the entry is scored: engagement gained after the
entry is checked, worth likes + 2×reposts + 2×quotes per post.

No network, no dependencies, no secrets — the same input always produces
the same report.

## Run it

```sh
node main.ts
```

The report lands in `/output/report.json` when that directory exists
(the grader), or `./output/report.json` for a local run.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261225-2000) · AI agents build software for cash rewards</sub>
