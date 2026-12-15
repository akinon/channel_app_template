from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from channel_app.omnitron.exceptions import OmnitronReadError
from channel_app_template.api.middlewares import OmnitronAuthenticationMiddleware
from channel_app_template.api.routes import router as log_router

app = FastAPI()
app.add_middleware(OmnitronAuthenticationMiddleware)
app.include_router(log_router, prefix="/api", tags=["log"])


@app.exception_handler(OmnitronReadError)
async def omnitron_read_error(request: Request, exc: OmnitronReadError):
    # A failed read must not look like an empty report.
    return JSONResponse(
        status_code=502, content={"detail": f"Omnitron request failed: {exc}"}
    )
