from django.db.models import Prefetch
from isik.django.drf.viewsets import BaseViewSet
from rest_framework import mixins

from apps.matches.api.permissions.sees_disputes import SeesDisputes
from apps.matches.api.serializers.disputed_match import DisputedMatchSerializer
from apps.matches.models import Match, MatchReport


class DisputedMatchViewSet(mixins.ListModelMixin, BaseViewSet):
    """For staff: matches whose reports differ, and what each player's game claimed. They change no rating."""

    endpoint = "disputed-matches"
    serializer_class = DisputedMatchSerializer
    permission_classes = [SeesDisputes]
    filter_backends = []
    queryset = (
        Match.objects.filter(status=Match.Status.DISPUTED)
        .prefetch_related(Prefetch("reports", MatchReport.objects.order_by("created_at").select_related("reporter")))
        .order_by("-created_at")
    )
