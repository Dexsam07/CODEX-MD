# CODEX-MD — local code hi deploy hota hai, kisi dusre repo/base se clone nahi.
FROM node:20-bookworm-slim

WORKDIR /root/CODEX-MD

RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg git python3 make g++ ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable

COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --ignore-engines || yarn install --ignore-engines

COPY . .

CMD ["npm", "run", "docker"]
