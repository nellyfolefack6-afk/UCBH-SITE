FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app/backend

COPY backend/requirements-cloudrun.txt .
RUN pip install --no-cache-dir -r requirements-cloudrun.txt

COPY backend/ .
# The ZIP export in La Centrale packages the site sources too.
COPY frontend/src /app/frontend/src
COPY frontend/public /app/frontend/public
COPY frontend/package.json frontend/craco.config.js frontend/tailwind.config.js /app/frontend/
COPY README.md DEPLOIEMENT.md netlify.toml /app/

CMD exec uvicorn server:app --host 0.0.0.0 --port ${PORT:-8080} --proxy-headers --forwarded-allow-ips="*"
