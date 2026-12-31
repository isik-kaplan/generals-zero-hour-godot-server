"""Outside development nothing starts with a secret of .env.example, which this suite's own environment holds."""

import os
import subprocess
import sys

import pytest
from django.core.exceptions import ImproperlyConfigured

from apps.common.sample_secrets import SAMPLES, STORAGE_SAMPLES, refuse_sample_secrets


GARAGE = {"COMPOSE_PROFILES": "cache,local-storage"}


@pytest.mark.parametrize("name", [*SAMPLES, *STORAGE_SAMPLES])
def test_a_secret_of_the_example_is_refused_by_name_and_never_shown(name):
    with pytest.raises(ImproperlyConfigured) as error:
        refuse_sample_secrets(False, {**GARAGE, name: os.environ[name]})
    assert str(error.value) == (
        f"These still hold the values of .env.example, which anybody can read: {name}. scripts/setup.sh makes new ones."
    )


def test_every_copied_one_is_named_and_a_literal_line_break_changes_nothing():
    signing_key = os.environ["COLDWAKE__OAUTH_PROVIDER__SIGNING_KEY"].replace("\\n", "\n").replace("\n", "\\n")
    ticket_key = os.environ["COLDWAKE__MATCHES__TICKET_KEY"]
    with pytest.raises(
        ImproperlyConfigured, match="COLDWAKE__OAUTH_PROVIDER__SIGNING_KEY, COLDWAKE__MATCHES__TICKET_KEY"
    ):
        refuse_sample_secrets(
            False,
            {"COLDWAKE__OAUTH_PROVIDER__SIGNING_KEY": signing_key, "COLDWAKE__MATCHES__TICKET_KEY": ticket_key},
        )


def test_development_own_secrets_and_a_storage_that_does_not_run_are_fine():
    refuse_sample_secrets(True, os.environ)
    refuse_sample_secrets(False, dict.fromkeys(SAMPLES, "one of its own"))
    refuse_sample_secrets(False, {name: os.environ[name] for name in STORAGE_SAMPLES})


def test_the_settings_themselves_refuse_them():
    """A fresh interpreter, since settings are built once, at import."""
    result = subprocess.run(
        [sys.executable, "-c", "from coldwake import settings"],
        env={**os.environ, "COLDWAKE__DEBUG": "false"},
        capture_output=True,
        text=True,
    )
    assert result.returncode != 0
    assert "COLDWAKE__MATCHES__TICKET_KEY" in result.stderr
    assert os.environ["COLDWAKE__MATCHES__TICKET_KEY"] not in result.stderr
