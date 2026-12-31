# Image unique pour l'application et le worker.
FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Les réécritures Next sont figées à la construction : adresse interne de Logto.
ENV LOGTO_INTERNAL_URL=http://logto:3001 NEXT_TELEMETRY_DISABLED=1
RUN npm run build
ENV NODE_ENV=production
EXPOSE 3400
CMD ["npx", "next", "start", "-p", "3400"]
