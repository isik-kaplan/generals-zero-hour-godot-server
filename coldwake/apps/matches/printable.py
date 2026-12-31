from django.core.exceptions import ValidationError
from django.utils.translation import gettext_lazy as _
from isik.django.apps.common.db.constraints import no_database_form


@no_database_form("str.isprintable follows Unicode's tables, which a column has no word for.")
def validate_printable(value):
    """Refuses control characters and the marks that turn the reading direction around, which could fake a name."""
    if not value.isprintable():
        raise ValidationError(_("Only printable characters."), code="not_printable")
