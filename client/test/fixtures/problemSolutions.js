// Reference solutions for every practice problem. Used only by tests: they prove each visible,
// hidden and stress test case is correct and that an efficient solution fits the time limit.
export const SOLUTIONS = {
  "two-sum": (nums, target) => {
    const seen = new Map();
    for (let i = 0; i < nums.length; i++) {
      if (seen.has(target - nums[i])) return [seen.get(target - nums[i]), i];
      seen.set(nums[i], i);
    }
  },
  "contains-duplicate": (nums) => new Set(nums).size !== nums.length,
  "valid-anagram": (s, t) => s.length === t.length && [...s].sort().join("") === [...t].sort().join(""),
  "majority-element": (nums) => {
    let c = 0,
      cand;
    for (const x of nums) {
      if (!c) cand = x;
      c += x === cand ? 1 : -1;
    }
    return cand;
  },
  "missing-number": (nums) => (nums.length * (nums.length + 1)) / 2 - nums.reduce((a, b) => a + b, 0),
  "product-except-self": (nums) => {
    const out = Array(nums.length).fill(1);
    for (let i = 1; i < nums.length; i++) out[i] = out[i - 1] * nums[i - 1];
    for (let i = nums.length - 1, r = 1; i >= 0; r *= nums[i--]) out[i] *= r;
    return out;
  },
  "move-zeroes": (nums) => [...nums.filter((x) => x !== 0), ...nums.filter((x) => x === 0)],
  "rotate-array": (nums, k) => {
    const n = nums.length;
    k %= n;
    return [...nums.slice(n - k), ...nums.slice(0, n - k)];
  },
  "plus-one": (digits) => {
    const d = [...digits];
    for (let i = d.length - 1; i >= 0; i--) {
      if (d[i] < 9) {
        d[i]++;
        return d;
      }
      d[i] = 0;
    }
    return [1, ...d];
  },
  intersection: (a, b) => [...new Set(a.filter((x) => new Set(b).has(x)))].sort((x, y) => x - y),
  "valid-palindrome": (s) => {
    const c = s.toLowerCase().replace(/[^a-z0-9]/g, "");
    return c === [...c].reverse().join("");
  },
  "merge-sorted": (a, b) => {
    const out = [];
    let i = 0,
      j = 0;
    while (i < a.length || j < b.length) out.push(j >= b.length || (i < a.length && a[i] <= b[j]) ? a[i++] : b[j++]);
    return out;
  },
  "best-time-stock": (prices) => {
    let lo = Infinity,
      best = 0;
    for (const p of prices) {
      lo = Math.min(lo, p);
      best = Math.max(best, p - lo);
    }
    return best;
  },
  "longest-substring": (s) => {
    const last = new Map();
    let best = 0;
    for (let i = 0, l = 0; i < s.length; i++) {
      if (last.get(s[i]) >= l) l = last.get(s[i]) + 1;
      last.set(s[i], i);
      best = Math.max(best, i - l + 1);
    }
    return best;
  },
  "container-water": (h) => {
    let l = 0,
      r = h.length - 1,
      best = 0;
    while (l < r) {
      best = Math.max(best, Math.min(h[l], h[r]) * (r - l));
      if (h[l] < h[r]) l++;
      else r--;
    }
    return best;
  },
  "reverse-words": (s) => s.trim().split(/\s+/).reverse().join(" "),
  "first-unique": (s) => {
    const c = {};
    for (const ch of s) c[ch] = (c[ch] || 0) + 1;
    return [...s].findIndex((ch) => c[ch] === 1);
  },
  "common-prefix": (strs) => {
    let p = strs[0] || "";
    while (!strs.every((s) => s.startsWith(p))) p = p.slice(0, -1);
    return p;
  },
  "roman-to-int": (s) => {
    const v = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
    return [...s].reduce((sum, ch, i) => sum + (v[ch] < (v[s[i + 1]] || 0) ? -v[ch] : v[ch]), 0);
  },
  "valid-parentheses": (s) => {
    const st = [],
      pair = { ")": "(", "]": "[", "}": "{" };
    for (const ch of s) {
      if (pair[ch]) {
        if (st.pop() !== pair[ch]) return false;
      } else st.push(ch);
    }
    return st.length === 0;
  },
  capitalize: (s) =>
    s
      .split(" ")
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w))
      .join(" "),
  "count-vowels": (s) => (s.match(/[aeiou]/gi) || []).length,
  "binary-search": (nums, t) => {
    let lo = 0,
      hi = nums.length - 1;
    while (lo <= hi) {
      const m = (lo + hi) >> 1;
      if (nums[m] === t) return m;
      if (nums[m] < t) lo = m + 1;
      else hi = m - 1;
    }
    return -1;
  },
  "search-insert": (nums, t) => {
    let lo = 0,
      hi = nums.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (nums[m] < t) lo = m + 1;
      else hi = m;
    }
    return lo;
  },
  sqrt: (x) => {
    let lo = 0,
      hi = x;
    while (lo < hi) {
      const m = Math.ceil((lo + hi) / 2);
      if (m * m <= x) lo = m;
      else hi = m - 1;
    }
    return lo;
  },
  fizzbuzz: (n) =>
    Array.from({ length: n }, (_, i) => ((i + 1) % 15 === 0 ? "FizzBuzz" : (i + 1) % 3 === 0 ? "Fizz" : (i + 1) % 5 === 0 ? "Buzz" : String(i + 1))),
  "is-prime": (n) => {
    if (n < 2) return false;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
    return true;
  },
  "count-primes": (n) => {
    if (n < 3) return 0;
    const comp = new Uint8Array(n);
    let c = 0;
    for (let i = 2; i < n; i++) {
      if (comp[i]) continue;
      c++;
      for (let j = i * i; j < n; j += i) comp[j] = 1;
    }
    return c;
  },
  gcd: (a, b) => (b ? SOLUTIONS.gcd(b, a % b) : a),
  "single-number": (nums) => nums.reduce((a, b) => a ^ b, 0),
  "hamming-weight": (n) => n.toString(2).split("1").length - 1,
  "climb-stairs": (n) => {
    let a = 1,
      b = 1;
    for (let i = 0; i < n; i++) [a, b] = [b, a + b];
    return a;
  },
  fibonacci: (n) => {
    let a = 0,
      b = 1;
    for (let i = 0; i < n; i++) [a, b] = [b, a + b];
    return a;
  },
  "max-subarray": (nums) => {
    let best = -Infinity,
      cur = 0;
    for (const x of nums) {
      cur = Math.max(x, cur + x);
      best = Math.max(best, cur);
    }
    return best;
  },
  "house-robber": (nums) => {
    let a = 0,
      b = 0;
    for (const x of nums) [a, b] = [b, Math.max(b, a + x)];
    return b;
  },
  "coin-change": (coins, amount) => {
    const dp = Array(amount + 1).fill(Infinity);
    dp[0] = 0;
    for (let a = 1; a <= amount; a++) for (const c of coins) if (c <= a) dp[a] = Math.min(dp[a], dp[a - c] + 1);
    return dp[amount] === Infinity ? -1 : dp[amount];
  },
  "unique-paths": (m, n) => {
    const row = Array(n).fill(1);
    for (let i = 1; i < m; i++) for (let j = 1; j < n; j++) row[j] += row[j - 1];
    return row[n - 1];
  },
  lis: (nums) => {
    const tails = [];
    for (const x of nums) {
      let lo = 0,
        hi = tails.length;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (tails[m] < x) lo = m + 1;
        else hi = m;
      }
      tails[lo] = x;
    }
    return tails.length;
  },
  "edit-distance": (a, b) => {
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] : 1 + Math.min(prev[j - 1], prev[j], cur[j - 1]);
      prev = cur;
    }
    return prev[b.length];
  },
  "pascal-row": (r) => {
    const row = [1];
    for (let k = 1; k <= r; k++) row.push((row[k - 1] * (r - k + 1)) / k);
    return row;
  },
  flatten: (arr) => arr.reduce((out, x) => out.concat(Array.isArray(x) ? SOLUTIONS.flatten(x) : x), []),
};
