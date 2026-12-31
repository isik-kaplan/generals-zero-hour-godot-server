"""How many stood against how many, worked out from the teams when a match is kept."""

from collections import Counter


FREE_FOR_ALL = "ffa"


def format_of(teams):
    """`teams` is each player's team number: 1v1, 1v2, 2v2v2 and so on, the smaller team first, or ffa4 where four play
    each for themselves."""
    sizes = sorted(Counter(teams).values())
    if len(sizes) > 2 and set(sizes) == {1}:
        return f"{FREE_FOR_ALL}{len(sizes)}"
    return "v".join(map(str, sizes))
