START = 1500
K = 32


def points_won(winner, loser):
    """What the winner gains and the loser gives up: the sum of all ratings never changes."""
    expected = 1 / (1 + 10 ** ((loser - winner) / 400))
    return round(K * (1 - expected))
