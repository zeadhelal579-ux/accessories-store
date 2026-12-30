FROM node:24-bookworm-slim
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ENV API_ORIGIN=http://backend:8000
RUN npm run build && chown -R node:node /app/.next
USER node
CMD ["npm","start"]
