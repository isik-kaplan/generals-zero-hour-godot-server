from django.urls import path
from isik.django.apps.inbound import mail_reports

from apps.common.api.routers import AppRouter
from apps.notifications.api.viewsets.device import DeviceViewSet
from apps.notifications.api.viewsets.inbox import InboxViewSet
from apps.notifications.api.viewsets.notice_kind import NoticeKindViewSet
from apps.notifications.api.viewsets.notice_kind_policy import NoticeKindPolicyViewSet
from apps.notifications.api.viewsets.one_off_notice import OneOffNoticeViewSet
from apps.notifications.api.viewsets.subscription import SubscriptionViewSet


app_name = "notifications"

router = AppRouter()
router.register("notifications/inbox", InboxViewSet, basename=InboxViewSet.endpoint)
router.register("notifications/subscriptions", SubscriptionViewSet, basename=SubscriptionViewSet.endpoint)
router.register("notifications/kinds", NoticeKindViewSet, basename=NoticeKindViewSet.endpoint)
router.register("notifications/policies", NoticeKindPolicyViewSet, basename=NoticeKindPolicyViewSet.endpoint)
router.register("one-off-notices", OneOffNoticeViewSet, basename=OneOffNoticeViewSet.endpoint)
router.register("notifications/devices", DeviceViewSet, basename=DeviceViewSet.endpoint)

urlpatterns = [
    *router.urls,
    # The adapter's verifier is what lets a request in.
    path("inbound/email/", mail_reports.receive, name="mail-reports"),
]
