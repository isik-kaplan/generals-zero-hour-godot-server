"""A season is a quarter of a year in UTC, named like 2027-Q1: nobody has to open or close one."""

SEASON = r"\d{4}-Q[1-4]"
# The rating over all seasons.
OVERALL = ""


def season_of(moment):
    return f"{moment.year}-Q{(moment.month - 1) // 3 + 1}"
