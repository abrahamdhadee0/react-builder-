FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_API_BASE=/api
ENV VITE_API_BASE=$VITE_API_BASE
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
# API_UPSTREAM: in-cluster api-gateway service (k8s/services/api-gateway.yaml)
ENV API_UPSTREAM=http://api-gateway.lovable-core.svc.cluster.local
EXPOSE 80
