"""The course of a match: what everybody had, every ten seconds. The server can't tell it itself: only the game knows,
playing the replay again without a picture. That game reads a stranger's file, so it runs somewhere that reaches
nothing, and what it says is checked here like anything from outside."""

from django.db.models import F

from apps.matches.api.serializers.course import CourseSerializer
from apps.matches.models import MatchCourse, Replay


def course_of(match):
    """The course as it is kept, or None: not worked out yet, or from a shorter replay than there is now."""
    course = MatchCourse.objects.filter(replay__match=match).select_related("replay").first()
    return course.content if course and course.steps == course.replay.steps else None


def replays_without_course(rules):
    """The replays recorded with these rules whose course nobody has worked out, the newest first."""
    current = MatchCourse.objects.filter(steps=F("replay__steps")).values("replay")
    return Replay.objects.filter(rules__in=rules).exclude(pk__in=current).order_by("-created_at")


def keep_course(replay, said):
    """Checks what the game said and keeps it. Raises DRF's ValidationError for anything that is no course."""
    course = CourseSerializer(data=said)
    course.is_valid(raise_exception=True)
    seats = set(replay.match.players.values_list("seat", flat=True))
    content = {**course.data, "seats": [seat for seat in course.data["seats"] if seat["seat"] in seats]}
    return MatchCourse.objects.update_or_create(replay=replay, defaults={"steps": replay.steps, "content": content})[0]
