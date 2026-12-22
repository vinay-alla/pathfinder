# Performance

Measured on 22 December 2026 with `server/scripts/load-test.js` (autocannon for the API, `socket.io-client` for live updates). It fills a throwaway database with 1,000 listings, so nothing here touches the live site.

```bash
npm run load-test --prefix server
```

Two set-ups:

- **Laptop:** AMD Ryzen 9 8945H, Node 24, server, database and load on the same machine. 50 requests at a time.
- **Small server:** a container limited to 0.1 CPU and 512 MB, the size of Render's free plan, on Node 22 with the database in its own container. 5 requests at a time. This is the honest guide to how the live site behaves, but it isn't the live site: that adds the internet, a remote database and noisy neighbours.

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

8 seconds each, no failed requests in any run.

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

- The small server ranks jobs for about 10 students a second. That is enough for a demo or one class, and not for a campus opening the page at the same moment. The first thing to buy is CPU.
- Checking a Python solution took about 25 seconds at 0.1 CPU, one at a time. It happens after the reply, so the student isn't kept waiting, but a busy lab session would build a queue.
- A sleeping free server takes up to a minute to answer its first request. No number above includes that.
- Live updates work on one server. Running several needs Socket.IO's Redis adapter.
