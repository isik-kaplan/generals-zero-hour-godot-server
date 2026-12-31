import json
import sys

from django.core.management.base import BaseCommand, CommandError
from rest_framework.exceptions import ValidationError

from apps.matches.courses import keep_course, replays_without_course
from apps.matches.models import Replay
from apps.matches.one_file import with_views


class Command(BaseCommand):
    help = (
        "The course of a match, worked out by the game from its replay: `missing` lists the replays without one, "
        "`replay` writes one's file to the output, `keep` reads what the game said of it from the input."
    )

    def add_arguments(self, parser):
        tasks = parser.add_subparsers(dest="task", required=True)
        tasks.add_parser("missing").add_argument("rules", type=int, nargs="+", help="The rules your game plays.")
        for task in ("replay", "keep"):
            tasks.add_parser(task).add_argument("replay", help="The replay's id.")

    def handle(self, *args, **options):
        if options["task"] == "missing":
            for replay in replays_without_course(options["rules"]).values_list("pk", flat=True):
                self.stdout.write(str(replay))
            return
        replay = Replay.objects.filter(pk=options["replay"], rules__isnull=False).first()
        if replay is None:
            raise CommandError("There is no such replay.")
        if options["task"] == "replay":
            sys.stdout.buffer.write(with_views(replay))
            return
        try:
            keep_course(replay, json.load(sys.stdin))
        except (ValidationError, ValueError) as error:
            raise CommandError(f"That is no course: {error}") from error
        self.stdout.write(self.style.SUCCESS("Kept."))
