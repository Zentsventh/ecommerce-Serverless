# syntax=docker/dockerfile:1.7
FROM node:22-bookworm-slim AS assets
WORKDIR /app
COPY package.json package-lock.json ./
ENV PUPPETEER_SKIP_DOWNLOAD=true
RUN npm ci --ignore-scripts
COPY resources ./resources
COPY public/images/optimized ./public/images/optimized
COPY vite.config.js ./
RUN npm run build

FROM node:22-bookworm-slim AS browser-deps
WORKDIR /app
COPY package.json package-lock.json ./
ENV PUPPETEER_SKIP_DOWNLOAD=true
RUN npm ci --omit=dev --ignore-scripts

FROM php:8.3-cli-bookworm AS vendor
RUN apt-get update && apt-get install -y --no-install-recommends git unzip libzip-dev libicu-dev libpng-dev libjpeg62-turbo-dev libfreetype6-dev libwebp-dev libonig-dev libxml2-dev libcurl4-openssl-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp \
    && docker-php-ext-install -j"$(nproc)" bcmath curl dom exif gd intl mbstring pdo_mysql zip \
    && rm -rf /var/lib/apt/lists/*
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
WORKDIR /app
COPY composer.json composer.lock ./
COPY app ./app
COPY bootstrap ./bootstrap
COPY config ./config
COPY database ./database
COPY routes ./routes
COPY artisan ./artisan
RUN composer install --no-dev --no-scripts --no-interaction --prefer-dist --no-progress --classmap-authoritative

FROM php:8.3-apache-bookworm AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates chromium libzip-dev libicu-dev libpng-dev libjpeg62-turbo-dev libfreetype6-dev libwebp-dev libonig-dev libxml2-dev libcurl4-openssl-dev default-mysql-client \
    && docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp \
    && docker-php-ext-install -j"$(nproc)" bcmath curl dom exif gd intl mbstring pdo_mysql zip opcache pcntl \
    && a2enmod rewrite headers remoteip \
    && rm -rf /var/lib/apt/lists/*
COPY docker/apache.conf /etc/apache2/sites-available/000-default.conf
COPY docker/php.ini /usr/local/etc/php/conf.d/production.ini
COPY docker/start.sh /usr/local/bin/start-app
COPY --from=browser-deps /usr/local/bin/node /usr/local/bin/node
RUN chmod +x /usr/local/bin/start-app && sed -i 's/Listen 80/Listen 8080/' /etc/apache2/ports.conf
WORKDIR /var/www/html
COPY --chown=www-data:www-data . .
COPY --from=vendor --chown=www-data:www-data /app/vendor ./vendor
COPY --from=browser-deps --chown=www-data:www-data /app/node_modules ./node_modules
COPY --from=assets --chown=www-data:www-data /app/public/build ./public/build
RUN mkdir -p storage/app/public storage/app/private storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && chown -R www-data:www-data storage bootstrap/cache \
    && rm -f public/hot
ENV APP_ENV=production APP_DEBUG=false LOG_CHANNEL=stderr NODE_PATH=/var/www/html/node_modules PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
ENV APACHE_RUN_DIR=/tmp APACHE_LOCK_DIR=/tmp APACHE_LOG_DIR=/tmp
EXPOSE 8080
USER www-data
CMD ["start-app", "web"]
