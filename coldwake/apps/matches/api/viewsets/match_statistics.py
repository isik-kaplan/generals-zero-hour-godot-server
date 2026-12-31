from drf_spectacular.utils import extend_schema
from isik.django.drf.viewsets import BaseViewSet
from rest_framework.response import Response

from apps.matches.api.serializers.match_statistics import MatchStatisticsSerializer
from apps.matches.match_statistics import statistics
from apps.matches.models import Match


class MatchStatisticsViewSet(BaseViewSet):
    """What all finished matches together say."""

    endpoint = "match-statistics"
    # Only the schema generator reads it.
    queryset = Match.objects.none()
    serializer_class = MatchStatisticsSerializer
    pagination_class = None
    filter_backends = []

    @extend_schema(responses=MatchStatisticsSerializer)
    def list(self, request):
        return Response(MatchStatisticsSerializer(statistics()).data)
