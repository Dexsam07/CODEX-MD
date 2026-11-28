FROM quay.io/lyfe00011/md:beta
RUN git clone https://github.com/Dexsam07/CODEX-MD.git /root/CODEX-MD/
WORKDIR /root/CODEX-MD/
RUN yarn install
CMD ["npm", "start"]