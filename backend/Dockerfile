FROM node:20-bookworm-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci

EXPOSE 8080

CMD ["npm", "run", "dev", "--", "--legacy-watch"]