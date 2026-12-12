FROM node:22-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive
ENV NODE_ENV=production
ENV HOME=/tmp

# Install LibreOffice (Writer + Impress for .doc/.docx/.ppt/.pptx -> PDF),
# standard fonts for clean PDF rendering, and CA certificates for TLS DB/API connections.
RUN apt-get update && apt-get install -y --no-install-recommends \
    libreoffice-writer \
    libreoffice-impress \
    libreoffice-common \
    fonts-liberation \
    fonts-dejavu-core \
    fontconfig \
    ca-certificates \
  && fc-cache -f \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY . .

RUN mkdir -p \
    uploads/chat-files \
    uploads/community-posts \
    storage/uploads/resources \
    storage/uploads/resource-previews

EXPOSE 5000

CMD ["npm", "start"]
