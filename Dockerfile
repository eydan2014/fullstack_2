FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_NUTRIVIDA_API=/api/v1
ARG VITE_NUTRIVIDA_MAPA_LAT
ARG VITE_NUTRIVIDA_MAPA_LNG
ARG VITE_NUTRIVIDA_MAPA_DIRECCION
RUN npm run build

FROM nginx:1.28-alpine
COPY nginx.docker.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
