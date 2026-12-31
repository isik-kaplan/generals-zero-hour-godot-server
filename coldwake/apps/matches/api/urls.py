from django.urls import path, re_path

from apps.common.api.routers import AppRouter
from apps.matches.api.viewsets.disputed_match import DisputedMatchViewSet
from apps.matches.api.viewsets.game_file import GameFileViewSet
from apps.matches.api.viewsets.map import MapViewSet
from apps.matches.api.viewsets.match import MatchViewSet
from apps.matches.api.viewsets.match_report import MatchReportViewSet
from apps.matches.api.viewsets.match_statistics import MatchStatisticsViewSet
from apps.matches.api.viewsets.match_ticket import MatchTicketViewSet
from apps.matches.api.viewsets.player import PlayerViewSet
from apps.matches.api.viewsets.rating import RatingViewSet
from apps.matches.api.viewsets.replay import ReplayViewSet
from apps.matches.api.viewsets.replay_view import ReplayViewViewSet
from apps.matches.api.viewsets.watch_pass import WatchPassViewSet
from apps.matches.api.viewsets.watched_file import WatchedFileViewSet


app_name = "matches"

router = AppRouter()
router.register("matches", MatchViewSet, basename=MatchViewSet.endpoint)
router.register("disputed-matches", DisputedMatchViewSet, basename=DisputedMatchViewSet.endpoint)
router.register("match-reports", MatchReportViewSet, basename=MatchReportViewSet.endpoint)
router.register("match-tickets", MatchTicketViewSet, basename=MatchTicketViewSet.endpoint)
router.register("maps", MapViewSet, basename=MapViewSet.endpoint)
router.register("match-statistics", MatchStatisticsViewSet, basename=MatchStatisticsViewSet.endpoint)
router.register("replays", ReplayViewSet, basename=ReplayViewSet.endpoint)
router.register("replay-views", ReplayViewViewSet, basename=ReplayViewViewSet.endpoint)
router.register("ratings", RatingViewSet, basename=RatingViewSet.endpoint)
router.register("players", PlayerViewSet, basename=PlayerViewSet.endpoint)
router.register("watch-passes", WatchPassViewSet, basename=WatchPassViewSet.endpoint)

urlpatterns = [
    *router.urls,
    # Folders and names of plain letters, none starting with a dot, so nothing leads out of the folder.
    re_path(
        r"^game-files/(?P<token>[\w:-]+)/(?P<name>\w[\w.-]*(?:/\w[\w.-]*)*)$",
        GameFileViewSet.as_view({"get": "retrieve"}),
        name="game-files",
    ),
    path(
        "watched-replays/<str:token>/<str:pk>/", WatchedFileViewSet.as_view({"get": "retrieve"}), name="watched-replays"
    ),
]
