"""DRF's throttles keyed on nginx's client IP: DRF's own X-Forwarded-For reading sees the frontend's
address on every page it renders."""

import ipaddress

from rest_framework import throttling
from rest_framework.permissions import SAFE_METHODS

from apps.common.client_ip import client_ip


# One IPv6 subscriber gets a whole /64; matches ALLAUTH_RATE_LIMIT_IPV6_PREFIX.
IPV6_PREFIX = 64


class ClientIdentity:
    def get_ident(self, request):
        ip = client_ip(request)
        try:
            address = ipaddress.ip_address(ip)
        except ValueError:
            return ip
        if address.version == 6:
            return str(ipaddress.IPv6Network(address).supernet(new_prefix=IPV6_PREFIX).network_address)
        return ip


class AnonymousRateThrottle(ClientIdentity, throttling.AnonRateThrottle):
    pass


class UserRateThrottle(ClientIdentity, throttling.UserRateThrottle):
    pass


class WriteRateThrottle(ClientIdentity, throttling.UserRateThrottle):
    """Whatever changes something, counted beside the limit on everything."""

    scope = "writes"

    def allow_request(self, request, view):
        return request.method in SAFE_METHODS or super().allow_request(request, view)


class ScopedRateThrottle(ClientIdentity, throttling.ScopedRateThrottle):
    pass


class OwnLimitAlone:
    """For a view whose own limit is wider than the general ones, which then don't count it."""

    def get_throttles(self):
        return [throttle for throttle in super().get_throttles() if isinstance(throttle, ScopedRateThrottle)]
