FROM node:22-slim
WORKDIR /app
COPY package.json ./
RUN npm install
COPY frontend ./frontend
COPY backend/src ./backend/src
RUN npm run build && npm prune --omit=dev
USER node
EXPOSE 3000
CMD ["npm","start"]
