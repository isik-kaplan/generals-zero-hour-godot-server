from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view

from apps.common.api.viewsets import BaseModelViewSet
from apps.matches.api.serializers.rating import RatingSerializer
from apps.matches.models import Rating


@extend_schema_view(
    list=extend_schema(
        parameters=[OpenApiParameter("season", str, description="Such as 2027-Q1; left out, the overall rating.")]
    )
)
class RatingViewSet(BaseModelViewSet):
    """The leaderboard: ratings from quick matches, of a season (`season=2027-Q1`) or overall (`season=`)."""

    model = Rating
    endpoint = "ratings"
    serializer_class = RatingSerializer
    http_method_names = ["get", "head", "options"]
    ordering_fields = ["points", "wins"]
    ordering = ["-points", "created_at"]

    def get_queryset(self):
        # A closed account keeps its rows, so its opponents' results still add up.
        ratings = super().get_queryset().filter(user__is_active=True).select_related("user")
        # Never both at once: a player would be listed once for each.
        return ratings.filter(kind=Rating.Kind.QUICK_1V1, season=self.request.query_params.get("season", ""))
