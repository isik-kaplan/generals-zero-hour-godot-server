import base64
from datetime import UTC, datetime

from django.conf import settings
from django.utils.translation import gettext_lazy as _
from drf_spectacular.utils import extend_schema
from isik.django.apps.idempotency.drf import IdempotencyMixin, NoIdempotencyKey
from isik.django.drf.error_handling import refusal
from isik.django.drf.viewsets import BaseViewSet
from rest_framework import status
from rest_framework.response import Response

from apps.common.api.refusals import SWITCHED_OFF
from apps.matches.api.permissions.plays_online import PlaysOnline
from apps.matches.api.serializers.match_ticket import MatchTicketSerializer
from apps.matches.models import MatchReport
from apps.matches.player_names import validate_player_name
from apps.matches.tickets import issue_ticket
from apps.oauth_provider.authentication import ApplicationTokenAuthentication


class MatchTicketViewSet(IdempotencyMixin, BaseViewSet):
    """Tickets that let the game's player into the match server under their own name, for a few minutes."""

    endpoint = "match-tickets"
    # Only the schema generator reads it: a ticket is no row.
    queryset = MatchReport.objects.none()
    serializer_class = MatchTicketSerializer
    # Tokens alone, so an expired one answers 401 and the game knows to refresh it.
    authentication_classes = [ApplicationTokenAuthentication]
    permission_classes = [PlaysOnline]
    token_actions = frozenset({"create"})
    throttle_scope = "match_tickets"
    idempotency_exempt_actions = {
        "create": NoIdempotencyKey(reason="a ticket is signed and forgotten, so asking twice changes nothing"),
    }

    @extend_schema(request=MatchTicketSerializer, responses={201: MatchTicketSerializer})
    def create(self, request):
        if settings.MATCH_TICKET_KEY is None:
            raise refusal(_("This site issues no tickets."), code=SWITCHED_OFF, status=403)
        asked = MatchTicketSerializer(data=request.data)
        asked.is_valid(raise_exception=True)
        name = request.user.username or ""
        # An account from before the rule, or made by hand, may have a name the game cannot carry.
        validate_player_name(name)
        ticket, expires = issue_ticket(
            settings.MATCH_TICKET_KEY,
            player_id=request.user.pk,
            name=name,
            connection=bytes.fromhex(asked.validated_data["connection"]),
        )
        shown = {
            "ticket": base64.b64encode(ticket).decode(),
            "expires_at": datetime.fromtimestamp(expires, tz=UTC),
            "player": request.user.pk,
            "name": name,
        }
        return Response(MatchTicketSerializer(shown).data, status=status.HTTP_201_CREATED)
