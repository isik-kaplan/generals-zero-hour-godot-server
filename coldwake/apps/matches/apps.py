from importlib import import_module

from django.apps import AppConfig


class MatchesConfig(AppConfig):
    # What the games report of matches, the ratings that follow, replays, and the match server's tickets.
    name = "apps.matches"

    def ready(self):
        import_module("apps.matches.receivers")
