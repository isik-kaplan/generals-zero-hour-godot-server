from django.conf import settings
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.common.api.serializers import BaseModelSerializer
from apps.matches.api.serializers.match_player import MatchPlayerSerializer
from apps.matches.api.serializers.replay import ReplaySerializer
from apps.matches.api.serializers.seat_statistics import SeatStatisticsSerializer
from apps.matches.models import Match
from apps.matches.watching import Watchable


class MatchSerializer(BaseModelSerializer):
    """A match and who played it."""

    players = MatchPlayerSerializer(many=True, read_only=True)
    replay = serializers.SerializerMethodField(help_text="Its replay, or null: it has none, or this site offers none.")
    watchable = serializers.SerializerMethodField(
        help_text="Whether you may watch its replay here. other_rules: you may, but no player has its rules. "
        "other_map: you may, but its map's files are not here. closed: only some accounts may. no: it has no replay."
    )
    statistics = serializers.SerializerMethodField(
        help_text="What each seat did, as the game that saw the most of the match counted it. Not checked."
    )

    class Meta:
        model = Match
        fields = [
            "id",
            "status",
            "map",
            "rules",
            "turns",
            "winning_team",
            "format",
            "with_computers",
            "quick",
            "rated",
            "players",
            "replay",
            "watchable",
            "statistics",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    @extend_schema_field(ReplaySerializer(allow_null=True))
    def get_replay(self, match):
        replay = getattr(match, "replay", None) if settings.MATCH_REPLAY_DOWNLOADS else None
        return replay and ReplaySerializer(replay, context=self.context).data

    @extend_schema_field(serializers.ChoiceField(Watchable.choices))
    def get_watchable(self, match):
        if not hasattr(match, "replay") or not settings.MATCH_PLAYER_RULES:
            return Watchable.NO
        if not self.context["may_watch"]:
            return Watchable.CLOSED
        if match.replay.rules not in settings.MATCH_PLAYER_RULES:
            return Watchable.OTHER_RULES
        return Watchable.YES if match.map.casefold() in settings.MATCH_PLAYER_MAPS else Watchable.OTHER_MAP

    @extend_schema_field(SeatStatisticsSerializer(many=True))
    def get_statistics(self, match):
        told = [report for report in match.reports.all() if report.statistics]
        return max(told, key=lambda report: report.turns).statistics if told else []
