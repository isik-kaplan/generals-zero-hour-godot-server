import pytest

from apps.matches.elo import points_won


@pytest.mark.parametrize(
    ("winner", "loser", "points"),
    [
        (1500, 1500, 16),
        # 400 points ahead is ten to one: 32 / 11 for the favourite, 320 / 11 for the outsider.
        (1900, 1500, 3),
        (1500, 1900, 29),
        (1600, 1500, 12),
        (1500, 1600, 20),
    ],
)
def test_an_upset_is_worth_more_than_an_expected_win(winner, loser, points):
    assert points_won(winner, loser) == points
