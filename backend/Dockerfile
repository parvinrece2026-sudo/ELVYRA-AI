
FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

COPY requirements.txt .

RUN pip install --no-cache-dir --retries 10 --timeout 300 -r requirements.txt

COPY app.py .

# Create a dedicated non-root application user.
RUN useradd --system --no-create-home appuser \
    && chown -R appuser:appuser /app

# Run the application without root privileges.
USER appuser

EXPOSE 5000

CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "1", "--threads", "4", "--timeout", "200", "app:app"]
