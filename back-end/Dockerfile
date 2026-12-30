FROM python:3.13-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --create-home store
COPY . .
RUN mkdir -p /app/media /app/staticfiles && chown -R store:store /app
USER store
CMD ["gunicorn","config.wsgi","--workers","3","--bind","0.0.0.0:8000","--timeout","40"]
