"""Choosing opponents for the rest of a session, after some of it has been played.

A round robin from scratch has everyone play everyone once before any rematch. That doesn't hold
partway through: players have already met some of the others, and some may have left. So this starts
from a round robin and keeps swapping opponents within a week, until everyone's matches and byes
are spread as evenly as they can be over the whole session.
"""

import heapq
import math
import random
from collections import Counter

# Two player ids. A bye has None for the second.
Pairing = tuple[int, int | None]

SWAPS_PER_MATCH = 250
MOST_SWAPS = 60_000
ATTEMPTS = 3


def _key(a: int | None, b: int | None) -> frozenset:
    return frozenset((a, b))


def _least_cost(counts: list[int], added: int) -> int:
    """The lowest sum of squares that adding this many matches to these counts can give."""
    heap = list(counts)
    heapq.heapify(heap)
    for _ in range(added if heap else 0):
        heapq.heapreplace(heap, heap[0] + 1)
    return sum(c * c for c in heap)


def _spread_out(
    rounds: list[list[Pairing]], times: Counter, least: int, rng: random.Random
) -> tuple[int, list[list[Pairing]]]:
    """Swap opponents until the times each pair meets are as even as possible. Squares make a third
    meeting count for more than a second one."""
    rounds = [list(r) for r in rounds]
    counts = Counter(times)
    for pairing in (p for r in rounds for p in r):
        counts[_key(*pairing)] += 1
    cost = sum(c * c for c in counts.values())
    best_cost, best = cost, [list(r) for r in rounds]
    if len(rounds[0]) < 2:
        return best_cost, best

    swaps = min(MOST_SWAPS, SWAPS_PER_MATCH * len(rounds) * len(rounds[0]))
    for i in range(swaps):
        if best_cost <= least:
            break
        # Now and then a swap that makes it worse is kept, less often as it goes on, so it
        # doesn't get stuck
        heat = 2 * (1 - i / swaps) + 0.05
        matches = rng.choice(rounds)
        x, y = rng.sample(range(len(matches)), 2)
        (a, b), (c, d) = matches[x], matches[y]
        if rng.random() < 0.5:
            c, d = d, c
        old, new = (_key(a, b), _key(c, d)), (_key(a, c), _key(b, d))
        change = 0
        for key in old:
            change -= 2 * counts[key] - 1
            counts[key] -= 1
        for key in new:
            change += 2 * counts[key] + 1
            counts[key] += 1
        if change > 0 and rng.random() >= math.exp(-change / heat):
            for key in new:
                counts[key] -= 1
            for key in old:
                counts[key] += 1
            continue
        matches[x], matches[y] = (a, c), (b, d)
        cost += change
        if cost < best_cost:
            best_cost, best = cost, [list(r) for r in rounds]
    return best_cost, best


def _rematches_last(
    rounds: list[list[Pairing]], times: Counter, last_week: set[frozenset], rng: random.Random
) -> list[list[Pairing]]:
    """Order the weeks so that nobody has the same opponent twice in a row if it can be helped, and
    new opponents come first."""
    left = list(rounds)
    rng.shuffle(left)
    seen = Counter(times)
    before = last_week
    ordered = []
    while left:
        chosen = min(
            left,
            key=lambda r: (
                sum(_key(*p) in before for p in r),
                sum(seen[_key(*p)] for p in r),
            ),
        )
        left.remove(chosen)
        ordered.append(chosen)
        before = {_key(*p) for p in chosen}
        seen.update(before)
    return ordered


def choose_matchups(
    rounds: list[list[Pairing]],
    played: list[Pairing],
    last_week: list[Pairing],
    rng: random.Random,
) -> list[list[Pairing]]:
    """Turn a new round robin into one that follows on from the matches and byes so far."""
    if not rounds:
        return rounds
    players = {p for pairing in rounds[0] for p in pairing}
    times = Counter(_key(*p) for p in played if set(p) <= players | {None})
    ids = sorted(p for p in players if p is not None)
    least = _least_cost(
        [times[_key(a, b)] for i, a in enumerate(ids) for b in ids[i + 1 :]],
        sum(b is not None and a is not None for r in rounds for a, b in r),
    )
    if None in players:
        least += _least_cost([times[_key(p, None)] for p in ids], len(rounds))
    else:
        # Nobody has a bye from here on, so the ones so far don't matter
        times = Counter({k: n for k, n in times.items() if None not in k})

    results = []
    for _ in range(ATTEMPTS):
        results.append(_spread_out(rounds, times, least, rng))
        if results[-1][0] <= least:
            break
    _, best = min(results, key=lambda r: r[0])

    homes = Counter(played)
    ordered = []
    for matches in _rematches_last(best, times, {_key(*p) for p in last_week}, rng):
        week = []
        for a, b in matches:
            # The bye goes second, and so does whoever was first the last time they met
            if a is None or (b is not None and homes[(a, b)] > homes[(b, a)]):
                a, b = b, a
            homes[(a, b)] += 1
            week.append((a, b))
        ordered.append(week)
    return ordered
