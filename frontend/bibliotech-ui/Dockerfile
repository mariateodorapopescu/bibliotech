# ---- build: compileaza Angular in mod productie ----
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx ng build --configuration production

# ---- rulare: nginx serveste fisierele statice si trimite /api spre backend ----
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/bibliotech-ui/browser /usr/share/nginx/html
EXPOSE 80
