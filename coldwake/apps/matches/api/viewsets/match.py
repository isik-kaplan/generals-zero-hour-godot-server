from django.db.models import Prefetch
from django.http import Http404
from drf_spectacular.utils import extend_schema
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.common.api.days import DaysSerializer, MonthSerializer, days_of_month
from apps.common.api.viewsets import BaseModelViewSet
from apps.matches.api.serializers.course import CourseSerializer
from apps.matches.api.serializers.match import MatchSerializer
from apps.matches.courses import course_of
from apps.matches.match_filters import MATCH_FILTERS
from apps.matches.models import Match, MatchPlayer
from apps.matches.watching import may_watch


class MatchViewSet(BaseModelViewSet):
    """Matches every signed-in player's game has reported, for anybody to read. One still waiting for a report is
    shown to nobody, or a single game could put anybody's name on this list."""

    model = Match
    endpoint = "matches"
    serializer_class = MatchSerializer
    http_method_names = ["get", "head", "options"]
    declared_filters = MATCH_FILTERS
    ordering_fields = ["created_at"]
    ordering = ["-created_at"]

    def get_serializer_context(self):
        return {**super().get_serializer_context(), "may_watch": may_watch(self.request.user)}

    def get_queryset(self):
        return (
            super()
            .get_queryset()
            .exclude(status=Match.Status.WAITING)
            .select_related("replay")
            .prefetch_related(
                Prefetch("players", MatchPlayer.objects.order_by("seat").select_related("user")),
                "reports",
                "replay__views",
            )
        )

    @extend_schema(responses=CourseSerializer)
    @action(detail=True, methods=["get"])
    def course(self, request, pk=None):
        """What everybody had, all along the match, or 404 while nobody has worked it out."""
        found = course_of(self.get_object())
        if found is None:
            raise Http404
        return Response(CourseSerializer(found).data)

    @extend_schema(parameters=[MonthSerializer], responses=DaysSerializer, filters=False)
    @action(detail=False, methods=["get"], pagination_class=None)
    def days(self, request):
        """The days of a month that have matches."""
        return Response(DaysSerializer(days_of_month(self.get_queryset(), "created_at", request.query_params)).data)
