import pytest
from django.conf import settings
from django.test import RequestFactory

from apps.tasks.starters import came_from


@pytest.mark.parametrize(
    ("headers", "client"),
    [
        ({"X-Session-Token": "a"}, "app"),
        ({"Origin": f"https://admin.{settings.PARENT_HOST}"}, "admin"),
        ({"Origin": f"https://{settings.PARENT_HOST}:3000"}, "website"),
        ({"Origin": "https://elsewhere.example"}, "api"),
        ({}, "api"),
    ],
)
def test_a_start_says_which_client_it_came_from(headers, client):
    assert came_from(RequestFactory().post("/", headers=headers)) == client
