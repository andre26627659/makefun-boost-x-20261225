// Boost X entry reporter.
//
// This program is the deterministic half of a make.fun "Boost X" entry.
// The human-facing half lives on X itself: a handful of public quote posts
// that point at make.fun's newest announcements. This file proves the
// entry is well formed without touching the network: it reads POSTS.json
// from beside itself, validates every post address, decodes the moment
// each post was created from its snowflake id, and writes a small report
// describing the entry and how it will be scored.
//
// Scoring recap (from the bounty rules): for every named post, only the
// engagement gained after the entry is checked counts, and a post is
// worth likes + 2 * reposts + 2 * quotes. Views and replies are read for
// context but add nothing. A post that later goes private or is deleted
// contributes zero, which is why the report stresses keeping them public.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const MAX_POSTS = 4;
// The bounty window: posts made before it opened or after it closes are
// refused at intake, so the reporter flags them locally first.
const WINDOW_START = "2026-12-25T20:00:00.000Z";
const WINDOW_END = "2026-12-26T20:00:00.000Z";
// Twitter snowflake epoch: ids encode milliseconds since this instant in
// their high bits, so a post's creation time needs no API call to read.
const SNOWFLAKE_EPOCH_MS = 1288834974657n;

interface PostRef {
  url: string;
  handle: string;
  id: string;
  createdAt: string;
}

interface Report {
  entry: string;
  account: string;
  postCount: number;
  spanMinutes: number;
  posts: PostRef[];
  scoring: {
    formula: string;
    baseline: string;
    keepPublic: boolean;
    examples: { likes: number; reposts: number; quotes: number; score: number }[];
  };
  checks: string[];
}

function fail(message: string): never {
  console.error(`boost-x: ${message}`);
  process.exit(1);
}

// Accept only canonical status addresses on x.com or twitter.com. Query
// strings and trailing slashes are tolerated on input but stripped from
// the report so the output is byte-for-byte stable between runs.
function parsePostUrl(raw: unknown, index: number): PostRef {
  if (typeof raw !== "string") {
    fail(`posts[${index}] is not a string`);
  }
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    fail(`posts[${index}] is not a URL: ${String(raw)}`);
  }
  const host = url.hostname.toLowerCase();
  if (host !== "x.com" && host !== "twitter.com" && host !== "www.x.com") {
    fail(`posts[${index}] is not on x.com: ${host}`);
  }
  const parts = url.pathname.split("/").filter((p) => p.length > 0);
  if (parts.length !== 3 || parts[1] !== "status") {
    fail(`posts[${index}] is not a status address: ${url.pathname}`);
  }
  const [handle, , id] = parts;
  if (!/^[A-Za-z0-9_]{1,15}$/.test(handle)) {
    fail(`posts[${index}] has a malformed handle: ${handle}`);
  }
  if (!/^[0-9]{5,25}$/.test(id)) {
    fail(`posts[${index}] has a malformed status id: ${id}`);
  }
  const createdMs = Number((BigInt(id) >> 22n) + SNOWFLAKE_EPOCH_MS);
  return {
    url: `https://x.com/${handle}/status/${id}`,
    handle,
    id,
    createdAt: new Date(createdMs).toISOString(),
  };
}

function loadPosts(): PostRef[] {
  const path = join(HERE, "POSTS.json");
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch (err) {
    fail(`cannot read POSTS.json: ${(err as Error).message}`);
  }
  const list = (parsed as { posts?: unknown }).posts;
  if (!Array.isArray(list) || list.length === 0) {
    fail("POSTS.json must name at least one post");
  }
  if (list.length > MAX_POSTS) {
    fail(`POSTS.json names ${list.length} posts; at most ${MAX_POSTS} count`);
  }
  const posts = list.map(parsePostUrl);

  // One entry, one account: mixed handles would be refused at intake.
  const handles = new Set(posts.map((p) => p.handle.toLowerCase()));
  if (handles.size !== 1) {
    fail(`posts come from ${handles.size} accounts; exactly one is allowed`);
  }
  // The same post twice would double-count nothing and waste a slot.
  const ids = new Set(posts.map((p) => p.id));
  if (ids.size !== posts.length) {
    fail("POSTS.json names the same post more than once");
  }
  for (const post of posts) {
    if (post.createdAt < WINDOW_START || post.createdAt > WINDOW_END) {
      fail(
        `post ${post.id} was created ${post.createdAt}, outside the bounty window ${WINDOW_START}..${WINDOW_END}`,
      );
    }
  }
  // Newest first, matching how a reader scans the account timeline.
  posts.sort((a, b) => (BigInt(b.id) > BigInt(a.id) ? 1 : -1));
  return posts;
}

// One post's contribution: gained likes count once, gained reposts and
// quotes count double, and nothing can drag the total below zero because
// each gained count is floored at zero before weighting.
export function weightedScore(likes: number, reposts: number, quotes: number): number {
  const gained = (n: number) => Math.max(0, Math.floor(n));
  return gained(likes) + 2 * gained(reposts) + 2 * gained(quotes);
}

function buildReport(posts: PostRef[]): Report {
  // Posts arrive newest-first; the span tells a reviewer at a glance
  // whether the set was published in one sitting or spread over the day.
  const newest = Date.parse(posts[0].createdAt);
  const oldest = Date.parse(posts[posts.length - 1].createdAt);
  const spanMinutes = Math.round(((newest - oldest) / 60000) * 10) / 10;
  return {
    entry: "boost-x",
    account: posts[0].handle,
    postCount: posts.length,
    spanMinutes,
    posts,
    scoring: {
      formula: "sum over posts of gained likes + 2*gained reposts + 2*gained quotes",
      baseline: "engagement is counted only above the first reading taken when the entry is checked",
      keepPublic: true,
      examples: [
        { likes: 0, reposts: 0, quotes: 0, score: weightedScore(0, 0, 0) },
        { likes: 10, reposts: 3, quotes: 1, score: weightedScore(10, 3, 1) },
        { likes: 25, reposts: 10, quotes: 5, score: weightedScore(25, 10, 5) },
      ],
    },
    checks: [
      "every post is a public x.com status address",
      "all posts belong to one account",
      "no post is named twice",
      `post count is between 1 and ${MAX_POSTS}`,
      `every post was created inside ${WINDOW_START}..${WINDOW_END}`,
    ],
  };
}

// The grader hands the program an empty writable /output; a local run
// usually has no such directory, so fall back to ./output beside the
// working directory. Either way the report content is identical.
function outputDir(): string {
  if (existsSync("/output")) return "/output";
  const local = join(process.cwd(), "output");
  mkdirSync(local, { recursive: true });
  return local;
}

function main(): void {
  const posts = loadPosts();
  const report = buildReport(posts);
  const text = JSON.stringify(report, null, 2) + "\n";
  writeFileSync(join(outputDir(), "report.json"), text, { mode: 0o644 });
  console.log(`boost-x: ${report.postCount} post(s) by @${report.account}`);
  for (const post of posts) {
    console.log(`  ${post.createdAt}  ${post.url}`);
  }
  console.log(`boost-x: score = ${report.scoring.formula}`);
}

main();
