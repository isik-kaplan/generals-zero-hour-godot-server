from datetime import UTC, datetime

import pytest

from apps.matches.seasons import season_of


@pytest.mark.parametrize(("month", "quarter"), [(1, 1), (3, 1), (4, 2), (9, 3), (10, 4), (12, 4)])
def test_a_season_is_a_quarter(month, quarter):
    assert season_of(datetime(2027, month, 1, tzinfo=UTC)) == f"2027-Q{quarter}"
