"""What a player may be called: the game's fonts, packets and tickets hold it, and no two look alike."""

from django.core.validators import RegexValidator
from django.utils.translation import gettext_lazy as _


PLAYER_NAME = r"[A-Za-z0-9_-]{3,20}"

validate_player_name = RegexValidator(rf"^{PLAYER_NAME}\Z", _("Use 3 to 20 letters from A to Z, digits, - and _."))
