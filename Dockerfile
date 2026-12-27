FROM node:22-alpine AS web
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend ./
COPY backend/src/types.ts /app/backend/src/types.ts
RUN npm run build

FROM node:22-alpine
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm install --omit=dev
COPY backend ./
COPY frontend/src/iplTeams.ts frontend/src/cricket.ts /app/frontend/src/
COPY --from=web /app/frontend/dist /app/frontend/dist
ENV NODE_ENV=production
EXPOSE 4000
CMD ["npm", "start"]
