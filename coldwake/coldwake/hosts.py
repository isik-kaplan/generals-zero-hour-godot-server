from django_hosts import host, patterns


host_patterns = patterns(
    "",
    host(r"api", "coldwake.urls.api", name="api"),
    host(r"auth", "coldwake.urls.auth", name="auth"),
)
