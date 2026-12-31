from isik.django.apps.features.drf import HasFeature

from apps.features.declarations import WATCH_REPLAYS
from apps.matches.watching import may_watch


class MayWatch(HasFeature(WATCH_REPLAYS)):
    """Whoever may watch replays here. Refused as a missing feature is."""

    def has_permission(self, request, view):
        return may_watch(request.user)
