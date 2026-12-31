from django.http import Http404
from drf_spectacular.utils import OpenApiParameter, extend_schema
from isik.django.drf.viewsets import BaseViewSet
from rest_framework.response import Response

from apps.matches.api.serializers.map import MapSerializer
from apps.matches.api.serializers.played_map import PlayedMapSerializer
from apps.matches.match_statistics import map_statistics, maps_played
from apps.matches.models import Match


class MapViewSet(BaseViewSet):
    """The maps matches were played on, and what those matches say of each."""

    endpoint = "maps"
    # Only the schema generator reads it: a map is a name matches carry, no row.
    queryset = Match.objects.none()
    serializer_class = MapSerializer
    pagination_class = None
    filter_backends = []
    lookup_value_regex = "[^/]+"

    @extend_schema(responses=PlayedMapSerializer(many=True))
    def list(self, request):
        """Every map with a match on it, the most played first."""
        return Response(PlayedMapSerializer(maps_played(), many=True).data)

    @extend_schema(parameters=[OpenApiParameter("id", str, "path", description="Its name in small letters.")])
    def retrieve(self, request, pk):
        found = map_statistics(pk.lower())
        if found is None:
            raise Http404
        return Response(MapSerializer(found).data)
