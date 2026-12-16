// Curated DSA sheet: well-known interview problems grouped by pattern, linked to LeetCode.
// Format per topic: "slug:E|M|H" separated by spaces.
const RAW = {
  "Arrays & Hashing": "two-sum:E contains-duplicate:E valid-anagram:E majority-element:E group-anagrams:M top-k-frequent-elements:M product-of-array-except-self:M valid-sudoku:M longest-consecutive-sequence:M sort-colors:M subarray-sum-equals-k:M",
  "Two Pointers": "valid-palindrome:E move-zeroes:E remove-duplicates-from-sorted-array:E two-sum-ii-input-array-is-sorted:M 3sum:M container-with-most-water:M trapping-rain-water:H",
  "Sliding Window": "best-time-to-buy-and-sell-stock:E maximum-average-subarray-i:E longest-substring-without-repeating-characters:M longest-repeating-character-replacement:M permutation-in-string:M minimum-window-substring:H sliding-window-maximum:H",
  Stack: "valid-parentheses:E next-greater-element-i:E min-stack:M evaluate-reverse-polish-notation:M generate-parentheses:M daily-temperatures:M car-fleet:M largest-rectangle-in-histogram:H",
  "Binary Search": "binary-search:E first-bad-version:E search-a-2d-matrix:M koko-eating-bananas:M find-minimum-in-rotated-sorted-array:M search-in-rotated-sorted-array:M time-based-key-value-store:M median-of-two-sorted-arrays:H",
  "Linked List": "reverse-linked-list:E merge-two-sorted-lists:E linked-list-cycle:E middle-of-the-linked-list:E reorder-list:M remove-nth-node-from-end-of-list:M copy-list-with-random-pointer:M add-two-numbers:M find-the-duplicate-number:M lru-cache:M merge-k-sorted-lists:H reverse-nodes-in-k-group:H",
  Trees: "invert-binary-tree:E maximum-depth-of-binary-tree:E diameter-of-binary-tree:E balanced-binary-tree:E same-tree:E subtree-of-another-tree:E lowest-common-ancestor-of-a-binary-search-tree:M binary-tree-level-order-traversal:M binary-tree-right-side-view:M count-good-nodes-in-binary-tree:M validate-binary-search-tree:M kth-smallest-element-in-a-bst:M construct-binary-tree-from-preorder-and-inorder-traversal:M binary-tree-maximum-path-sum:H serialize-and-deserialize-binary-tree:H",
  Tries: "implement-trie-prefix-tree:M design-add-and-search-words-data-structure:M word-search-ii:H",
  "Heap / Priority Queue": "kth-largest-element-in-a-stream:E last-stone-weight:E k-closest-points-to-origin:M kth-largest-element-in-an-array:M task-scheduler:M find-median-from-data-stream:H",
  Backtracking: "subsets:M combination-sum:M permutations:M subsets-ii:M combination-sum-ii:M word-search:M palindrome-partitioning:M letter-combinations-of-a-phone-number:M n-queens:H",
  Graphs: "flood-fill:E number-of-islands:M max-area-of-island:M clone-graph:M rotting-oranges:M pacific-atlantic-water-flow:M surrounded-regions:M course-schedule:M course-schedule-ii:M number-of-provinces:M redundant-connection:M word-ladder:H",
  "Advanced Graphs": "network-delay-time:M min-cost-to-connect-all-points:M cheapest-flights-within-k-stops:M swim-in-rising-water:H reconstruct-itinerary:H",
  "1-D Dynamic Programming": "climbing-stairs:E min-cost-climbing-stairs:E house-robber:M house-robber-ii:M longest-palindromic-substring:M palindromic-substrings:M decode-ways:M coin-change:M maximum-product-subarray:M word-break:M longest-increasing-subsequence:M partition-equal-subset-sum:M",
  "2-D Dynamic Programming": "unique-paths:M longest-common-subsequence:M best-time-to-buy-and-sell-stock-with-cooldown:M coin-change-ii:M target-sum:M interleaving-string:M edit-distance:M longest-increasing-path-in-a-matrix:H distinct-subsequences:H regular-expression-matching:H",
  Greedy: "maximum-subarray:M jump-game:M jump-game-ii:M gas-station:M hand-of-straights:M partition-labels:M valid-parenthesis-string:M",
  Intervals: "insert-interval:M merge-intervals:M non-overlapping-intervals:M minimum-interval-to-include-each-query:H",
  "Math & Bit Manipulation": "single-number:E number-of-1-bits:E counting-bits:E reverse-bits:E missing-number:E happy-number:E plus-one:E sum-of-two-integers:M reverse-integer:M pow-x-n:M rotate-image:M spiral-matrix:M set-matrix-zeroes:M",
};

const TITLE_OVERRIDES = {
  "3sum": "3Sum",
  "lru-cache": "LRU Cache",
  "pow-x-n": "Pow(x, n)",
  "two-sum-ii-input-array-is-sorted": "Two Sum II - Input Array Is Sorted",
  "implement-trie-prefix-tree": "Implement Trie (Prefix Tree)",
  "number-of-1-bits": "Number of 1 Bits",
  "search-a-2d-matrix": "Search a 2D Matrix",
};
const SMALL = new Set(["of", "a", "an", "in", "to", "the", "and", "from", "with", "for", "by", "is", "at"]);
const UPPER = { ii: "II", i: "I", bst: "BST", k: "K", n: "N" };

function titleFor(slug) {
  if (TITLE_OVERRIDES[slug]) return TITLE_OVERRIDES[slug];
  return slug
    .split("-")
    .map((w, i) => UPPER[w] || (i > 0 && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}

const LEVEL = { E: "Easy", M: "Medium", H: "Hard" };

export const DSA_SHEET = Object.entries(RAW).flatMap(([topic, list]) =>
  list.split(/\s+/).map((entry) => {
    const [id, d] = entry.split(":");
    return { id, title: titleFor(id), topic, difficulty: LEVEL[d], url: `https://leetcode.com/problems/${id}/` };
  })
);
export const DSA_BY_ID = new Map(DSA_SHEET.map((p) => [p.id, p]));
export const DSA_TOPICS = Object.keys(RAW);
