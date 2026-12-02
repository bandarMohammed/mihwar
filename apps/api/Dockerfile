# Built from the repository root (see docker-compose.yml): npm workspaces share one lockfile.
FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci
COPY apps/api apps/api
RUN npm run build -w @mihwar/api
ENV NODE_ENV=production
EXPOSE 3001
CMD ["npm", "run", "start:prod", "-w", "@mihwar/api"]
