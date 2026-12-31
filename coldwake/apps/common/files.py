"""A view authorizes, nginx sends, via `X-Accel-Redirect` to an `internal` location in
coldwake-server/template.nginx.conf: no worker tied up, and no public media URL.
"""

import mimetypes
import posixpath
from urllib.parse import quote

from django.core.files.storage import FileSystemStorage, default_storage
from django.http import HttpResponse
from django.utils.http import content_disposition_header


ACCEL_REDIRECT_HEADER = "X-Accel-Redirect"

# nginx's alias for the `media` volume FileSystemStorage writes to.
MEDIA_LOCATION = "/internal/media/"

# nginx's alias for the folder with the game's own files, which nothing else reads.
GAME_LOCATION = "/internal/game/"

# What the browser player itself is made of; all else there is data.
PLAYER_TYPES = {
    ".css": "text/css",
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript",
    ".mjs": "text/javascript",
    ".wasm": "application/wasm",
}

# nginx's location fetching from the bucket, and the header it reads the presigned URL from.
STORAGE_LOCATION = "/internal/storage/"
STORAGE_URL_HEADER = "X-Storage-Url"

# Seconds; nginx fetches as soon as the response arrives, and the client never sees the URL.
URL_LIFETIME = 60


def serve_file(name, *, as_attachment=False, filename=None):
    """Inline unless `as_attachment`, from wherever STORAGE__BACKEND keeps it. The disposition is set here
    because a bucket answering a range may leave its own out."""
    if isinstance(default_storage, FileSystemStorage):
        # The type is guessed from the name, as the upload's was.
        content_type, _ = mimetypes.guess_type(name)
        response = HttpResponse(content_type=content_type or "application/octet-stream")
        response[ACCEL_REDIRECT_HEADER] = MEDIA_LOCATION + quote(name)
    else:
        response = HttpResponse()
        response[ACCEL_REDIRECT_HEADER] = STORAGE_LOCATION
        response[STORAGE_URL_HEADER] = default_storage.url(name, expire=URL_LIFETIME)
    response["Content-Disposition"] = content_disposition_header(as_attachment, filename or posixpath.basename(name))
    return response


def serve_game_file(name):
    """One of the game's own files. `name` is a path nginx has not checked, so the route allows only plain ones."""
    content_type = PLAYER_TYPES.get(posixpath.splitext(name)[1], "application/octet-stream")
    response = HttpResponse(content_type=content_type)
    response[ACCEL_REDIRECT_HEADER] = GAME_LOCATION + name
    # Behind a passing address, and nobody's to keep.
    response["Cache-Control"] = "private, no-store"
    return response
