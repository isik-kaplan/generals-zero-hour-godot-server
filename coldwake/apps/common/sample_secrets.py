"""The secrets .env.example comes with are for a developer's own machine: anybody can read them."""

import hashlib

from django.core.exceptions import ImproperlyConfigured


# How the SHA-256 of each one starts, so no second copy of a key is kept here.
SAMPLES = {
    "COLDWAKE__SECRET_KEY": "4ded7126d0ae",
    "COLDWAKE__FRONTEND_KEY": "f789d08db5b9",
    "COLDWAKE__DB__PASSWORD": "3eb688a8e736",
    "COLDWAKE__BROKER__PASSWORD": "3eb688a8e736",
    "COLDWAKE__CACHE__PASSWORD": "3eb688a8e736",
    "COLDWAKE__SETUP__SUPERUSER__PASSWORD": "84cb785e7cc8",
    "COLDWAKE__OAUTH_PROVIDER__SIGNING_KEY": "bd55e2241164",
    "COLDWAKE__MATCHES__TICKET_KEY": "da72ef7e0cb5",
}
# Only the bundled Garage uses these: setup.sh leaves them alone where uploads go elsewhere.
STORAGE_SAMPLES = {
    "COLDWAKE__STORAGE__SECRET_ACCESS_KEY": "60e05bd1b195",
    "COLDWAKE__STORAGE__RPC_SECRET": "60e05bd1b195",
}


def is_sample(value, start):
    # A line break may arrive as a literal \n: that depends on who read the .env file.
    readable = value.replace("\\n", "\n").strip()
    return hashlib.sha256(readable.encode()).hexdigest().startswith(start)


def refuse_sample_secrets(debug, variables):
    """Fails startup outside development on a secret copied from .env.example."""
    if debug:
        return
    samples = dict(SAMPLES)
    if "local-storage" in variables.get("COMPOSE_PROFILES", "").split(","):
        samples |= STORAGE_SAMPLES
    copied = [name for name, start in samples.items() if is_sample(variables.get(name, ""), start)]
    if copied:
        raise ImproperlyConfigured(
            f"These still hold the values of .env.example, which anybody can read: {', '.join(copied)}. "
            "scripts/setup.sh makes new ones."
        )
