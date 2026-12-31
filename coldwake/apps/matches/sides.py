"""The three sides a faction fights for. The game names a faction in its own words, such as AmericaAirForceGeneral."""

from django.db import models
from django.db.models import Q


class Side(models.TextChoices):
    USA = "usa", "USA"
    CHINA = "china", "China"
    GLA = "gla", "GLA"


STARTS = {Side.USA: ("America", "USA"), Side.CHINA: ("China",), Side.GLA: ("GLA",)}


def side_of(faction):
    return next((side for side, starts in STARTS.items() if faction.startswith(starts)), None)


def fights_for(side, column="faction"):
    """The condition on a faction's column."""
    return Q(*((f"{column}__startswith", start) for start in STARTS[side]), _connector=Q.OR)
