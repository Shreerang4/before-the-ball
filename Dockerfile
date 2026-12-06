FROM node:24-bookworm-slim AS frontend
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js main.jsx Ground.jsx style.css ./
RUN npm run build

FROM python:3.13-slim
RUN useradd -m -u 1000 fan
WORKDIR /home/fan/app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY --chown=fan:fan app.py intelligence.py questions.py data_engine.py storage.py ./
COPY --chown=fan:fan data ./data
COPY --from=frontend /build/dist ./dist
RUN mkdir -p /data && chown fan:fan /data
USER fan
ENV COOKIE_SECURE=true PORT=7860 DATABASE_PATH=/data/before-the-ball.sqlite3 GROQ_MODEL=openai/gpt-oss-20b
EXPOSE 7860
CMD ["sh","-c","exec uvicorn app:app --host 0.0.0.0 --port \"$PORT\""]
