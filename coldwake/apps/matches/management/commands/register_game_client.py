from django.core.management.base import BaseCommand

from apps.matches.game_client import CLIENT_ID, register_game_client
from apps.oauth_provider.models import Application
from apps.users.models.user import User


class Command(BaseCommand):
    help = "Registers the game as an approved application, owned by the first superuser, if it isn't yet."

    def handle(self, *args, **options):
        if Application.objects.filter(client_id=CLIENT_ID).exists():
            self.stdout.write("The game is already registered, skipping.")
            return
        owner = User.objects.filter(is_superuser=True, is_active=True).order_by("created_at").first()
        if owner is None:
            self.stdout.write("There is no superuser to own the game's registration, skipping.")
            return
        register_game_client(owner)
        self.stdout.write(self.style.SUCCESS(f"Registered the game as '{CLIENT_ID}'."))
