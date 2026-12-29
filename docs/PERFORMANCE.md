# Performance

Measured from 22 to 24 December 2026 with `server/scripts/load-test.js` (autocannon for the API, `socket.io-client` for live updates). It fills a throwaway database with 1,000 listings, so nothing here touches the live site.

```bash
npm run load-test --prefix server
```

Two set-ups:

- **Laptop:** AMD Ryzen 9 8945H, Node 24, server, database and load on the same machine. 50 requests at a time.
- **Small server:** a container limited to 0.1 CPU and 512 MB, the size of Render's free plan, on Node 22 with the database in its own container. 5 requests at a time. This is the honest guide to how the live site behaves, but it isn't the live site: that adds the internet, a remote database and noisy neighbours.

## A whole class opening Jobs at once

This is what used to hurt on the small server. 60 students with long histories open their Jobs page in the same moment, twice, while somebody else reads a page every half second. Measured on 23 December, before and after, taking turns so both had the same conditions.

| Small server | Before (two runs) | After |
| --- | --- | --- |
| Jobs ranked for a student, requests/s | 9, 9 | **33** |
| Same, median / p99 | 400 / 1,496 ms | 103 / 501 ms |
| First visit: half have their page / the last one has it | 5.5 s / 9.9 s | 3.9 s / **5.6 s** |
| Coming back: half / the last one | 9.7 s / 10.0 s | 1.3 s / **1.9 s** |
| Slowest page for the bystander | 1.1 s, then 2.8 to 4.9 s | 0.8 s, then 0.6 s |
| Failed | 0 | 0 |

On the laptop the ranked list went from 552 to 1,779 requests a second, and the class's last page arrives in 121 ms (59 ms coming back).

A last run on the finished branch, with other programs open on the laptop: 1,525 ranked lists a second, the class done in 131 ms and 69 ms, 500 live connections with nothing missed, and no failures.

Both were measured again on 24 December, on the code that is live. The laptop matched: 1,520 ranked lists a second, the class done in 92 ms and 48 ms. The small server ranked 25 lists a second (p99 588 ms); the class had its pages after 6.6 s, and 3.0 s coming back, with 0.8 s at worst for the bystander. Nothing failed, no live update was missed, and memory stayed under 100 MB. Most endpoints were about a third slower than the day before, including those that hadn't changed, so take the table above as the good case.

What changed:

- A student's ranked list is remembered for ten minutes. It is worked out again as soon as the listings, a recruiter's job or anything it depends on in their profile changes, and whether they applied is always read fresh.
- The list only reads the stored summary of the student, not their whole record.
- Heavy requests take turns, two at a time. Anyone who has waited 8 seconds is told the server is busy, and the page shows "The server is busy. Retrying…" and asks again by itself, up to six times. With 60 students nobody got that far; it's there for bigger crowds.
- Idle connections stay open for two minutes instead of five seconds, so the host's proxy never reuses one that was just closed.

A first version limited the queue to 25 people, and the laptop then turned students away that it could have served in milliseconds. The limit is now the wait, not the length.

## Live updates

A recruiter moves a student to a new stage; the clock runs from the recruiter's click until the student's open tabs hear about it, so it includes saving to the database.

| | Laptop | Small server |
| --- | --- | --- |
| Connections open | 500 | 200 |
| Time to connect them all | 0.4 s | 5.7 s |
| Tabs told per change | 100 | 40 |
| Until the last tab hears, median | **6.2 ms** | **99 ms** |
| Until the last tab hears, 95th percentile | 9.5 ms | 294 ms |
| Events missed, of 24 changes | 0 | 0 |

A 0.1 CPU container works in bursts and then waits up to 100 ms for its next share, which is what the right-hand column mostly shows.

## Jobs endpoints

From 22 December, 8 seconds each, no failed requests in any run. The last row is before the change above.

| Endpoint | Laptop, requests/s | Laptop, median / p99 | Small server, requests/s | Small server, median / p99 |
| --- | --- | --- | --- | --- |
| Live listings (public) | 5,164 | 9 / 16 ms | 90 | 5 / 398 ms |
| Live listings, searched | 2,561 | 18 / 29 ms | 63 | 95 / 300 ms |
| Skill demand | 12,863 | 3 / 9 ms | 170 | 2 / 198 ms |
| Jobs ranked for a signed-in student | 552 | 87 / 135 ms | 10 | 399 / 1,094 ms |

### What the first run found

Ranking jobs was the slowest endpoint, so it was profiled and fixed. Each request tidied the same few hundred skill names thousands of times with regular expressions, wrote out all 1,000 listings to send 20, and counted the listings in the database again.

| Laptop, requests/s | Before | After |
| --- | --- | --- |
| Jobs ranked for a student | 223 | 552 |
| Live listings (public) | 2,053 | 5,164 |

After that the time is spread thinly, with no single step standing out.

## Candidate ranking

Recruiters' candidate lists used to load every visible student and score them on each request. Scores are now stored with the student and ranked by the database. With 5,000 students, one page went from **1,935 ms to 2.1 ms**, reading 24 documents instead of all of them.

## What this means

- The small server ranks jobs for about 25 to 33 students a second and copes with a class of 60 opening the page together. A whole campus at once would queue and see the busy message. The first thing to buy is CPU.
- Checking a Python solution took about 25 seconds at 0.1 CPU, one at a time. It happens after the reply, so the student isn't kept waiting, but a busy lab session would build a queue.
- A sleeping free server takes up to a minute to answer its first request. No number above includes that.
- One server is enough for these numbers. Several can share live updates and the cache through Redis ([how](DEPLOYMENT.md#more-than-one-copy)); no load test was run on several.
