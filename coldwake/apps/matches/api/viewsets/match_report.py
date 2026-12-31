from drf_spectacular.utils import extend_schema
from isik.django.apps.idempotency.drf import IdempotencyMixin, NoIdempotencyKey
from isik.django.drf.viewsets import BaseViewSet
from rest_framework import status
from rest_framework.response import Response

from apps.matches.api.permissions.plays_online import PlaysOnline
from apps.matches.api.serializers.match_report import MatchReportSerializer
from apps.matches.api.serializers.reported_match import ReportedMatchSerializer
from apps.matches.models import MatchReport
from apps.matches.reporting import report_match
from apps.oauth_provider.authentication import ApplicationTokenAuthentication


class MatchReportViewSet(IdempotencyMixin, BaseViewSet):
    """What the players' games say of each match. It counts once every signed-in player's game has said the same."""

    endpoint = "match-reports"
    # Only the schema generator reads it: nobody reads reports back.
    queryset = MatchReport.objects.none()
    serializer_class = MatchReportSerializer
    # Tokens alone, so an expired one answers 401 and the game knows to refresh it.
    authentication_classes = [ApplicationTokenAuthentication]
    permission_classes = [PlaysOnline]
    token_actions = frozenset({"create"})
    throttle_scope = "match_reports"
    idempotency_exempt_actions = {
        "create": NoIdempotencyKey(reason="the match's own key does it: the same report sent again changes nothing"),
    }

    @extend_schema(request=MatchReportSerializer, responses={201: ReportedMatchSerializer})
    def create(self, request):
        report = MatchReportSerializer(data=request.data, context=self.get_serializer_context())
        report.is_valid(raise_exception=True)
        match = report_match(request.user, **report.validated_data)
        return Response(ReportedMatchSerializer(match).data, status=status.HTTP_201_CREATED)
