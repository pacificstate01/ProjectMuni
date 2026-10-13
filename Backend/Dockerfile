FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# Every dependency ships a prebuilt wheel (psycopg2-binary bundles libpq),
# so no compiler or system libraries are needed in the image.
COPY requirements.txt .
RUN pip install --only-binary=:all: -r requirements.txt

# Unprivileged user: a compromised process can't modify the code or the system
RUN useradd --system --uid 1000 --user-group --no-create-home app

COPY --chown=root:root . .
COPY --chown=root:root --chmod=755 entrypoint.sh /entrypoint.sh
# The only path the app writes to (collectstatic)
RUN mkdir -p /app/staticfiles && chown app:app /app/staticfiles

USER app

EXPOSE 8000

# Run entrypoint (migrate + collectstatic + gunicorn)
ENTRYPOINT ["/entrypoint.sh"]
