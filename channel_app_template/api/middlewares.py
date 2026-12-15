from starlette.concurrency import run_in_threadpool
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

from channel_app_template.api import auth


class OmnitronAuthenticationMiddleware(BaseHTTPMiddleware):
    """Accepts requests carrying the channel token."""

    async def dispatch(self, request: Request, call_next):
        scheme, _, token = (request.headers.get("Authorization") or "").partition(" ")
        token = token.strip()
        if scheme != "Token" or not token:
            return JSONResponse(
                status_code=401,
                content={"detail": "Missing or invalid Authorization header"},
            )

        try:
            # Reading the token may call Omnitron: keep it off the event loop.
            is_valid = await run_in_threadpool(auth.token_provider.verify, token)
        except auth.ChannelUnavailable:
            return JSONResponse(
                status_code=503,
                content={"detail": "Omnitron is unavailable, try again later"},
            )

        if not is_valid:
            return JSONResponse(
                status_code=403, content={"detail": "Invalid or expired token"}
            )

        return await call_next(request)
