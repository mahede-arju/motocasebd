FROM node:24-slim
WORKDIR /app
COPY package.json *.js ./
COPY public ./public
RUN mkdir /data && chown node /data
ENV DATA_DIR=/data PORT=3000
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK CMD node -e "fetch('http://localhost:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "server.js"]
