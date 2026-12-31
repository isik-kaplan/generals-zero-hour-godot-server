from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Prints the public half of MATCHES__TICKET_KEY in hex, which the match server checks tickets with."

    def handle(self, *args, **options):
        if settings.MATCH_TICKET_KEY is None:
            raise CommandError("MATCHES__TICKET_KEY is empty: no tickets are issued.")
        self.stdout.write(settings.MATCH_TICKET_KEY.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw).hex())
