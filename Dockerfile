# syntax=docker/dockerfile:1.7
# ==============================================================================
# KIMORA Ecommerce - Multi-Stage Production-Grade Local Docker Image
# Stack: PHP 8.3 + Apache 2.4 + Node 22 (Vite build) + MySQL Client + Redis Ext
# ==============================================================================

# ------------------------------------------------------------------------------
# Stage 1: Frontend Assets Builder (React 19 + Inertia 3 + Tailwind 4 + Vite 7)
# ------------------------------------------------------------------------------
FROM node:22-bookworm-slim AS assets

WORKDIR /app
ENV PUPPETEER_SKIP_DOWNLOAD=true

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund

COPY vite.config.js ./
COPY resources ./resources
COPY public/images/optimized ./public/images/optimized

ARG VITE_APP_NAME="KIMORA Ferretería"
ARG VITE_REVERB_APP_KEY=""
ARG VITE_REVERB_HOST=""
ARG VITE_REVERB_PORT="443"
ARG VITE_REVERB_SCHEME="https"

ENV VITE_APP_NAME=${VITE_APP_NAME} \
    VITE_REVERB_APP_KEY=${VITE_REVERB_APP_KEY} \
    VITE_REVERB_HOST=${VITE_REVERB_HOST} \
    VITE_REVERB_PORT=${VITE_REVERB_PORT} \
    VITE_REVERB_SCHEME=${VITE_REVERB_SCHEME}

RUN npm run build

# ------------------------------------------------------------------------------
# Stage 2: PHP Composer Dependencies Builder (Linux x86_64 native vendor)
# ------------------------------------------------------------------------------
FROM php:8.3-cli-bookworm AS vendor

RUN set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends \
        git \
        unzip \
        libcurl4-openssl-dev \
        libfreetype6-dev \
        libicu-dev \
        libjpeg62-turbo-dev \
        libonig-dev \
        libpng-dev \
        libwebp-dev \
        libxml2-dev \
        libzip-dev \
    ; \
    docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp; \
    docker-php-ext-install -j"$(nproc)" \
        bcmath \
        curl \
        dom \
        exif \
        gd \
        intl \
        mbstring \
        pcntl \
        pdo_mysql \
        zip \
    ; \
    rm -rf /var/lib/apt/lists/*

COPY --from=composer:2.8 /usr/bin/composer /usr/bin/composer

WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install \
    --no-dev \
    --no-scripts \
    --no-autoloader \
    --no-interaction \
    --prefer-dist \
    --no-progress

COPY app ./app
COPY bootstrap ./bootstrap
COPY config ./config
COPY database ./database
COPY routes ./routes
COPY artisan ./artisan

RUN composer dump-autoload \
    --no-dev \
    --optimize \
    --classmap-authoritative \
    --no-scripts

# ------------------------------------------------------------------------------
# Stage 3: Lean Apache + PHP 8.3 Runtime (Web, Queue, Scheduler, Reverb)
# ------------------------------------------------------------------------------
FROM php:8.3-apache-bookworm AS runtime

RUN set -eux; \
    savedAptMark="$(apt-mark showmanual | grep -Ev '^(autoconf|dpkg-dev|file|g\+\+|gcc|libc-dev|libc6-dev|make|pkg-config|re2c|libcurl4-openssl-dev|libfreetype6-dev|libicu-dev|libjpeg62-turbo-dev|libonig-dev|libpng-dev|libwebp-dev|libxml2-dev|libzip-dev)$' || true)"; \
    apt-get update; \
    apt-get install -y --no-install-recommends \
        $PHPIZE_DEPS \
        libcurl4-openssl-dev \
        libfreetype6-dev \
        libicu-dev \
        libjpeg62-turbo-dev \
        libonig-dev \
        libpng-dev \
        libwebp-dev \
        libxml2-dev \
        libzip-dev \
    ; \
    docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp; \
    docker-php-ext-install -j"$(nproc)" \
        bcmath \
        curl \
        dom \
        exif \
        gd \
        intl \
        mbstring \
        opcache \
        pcntl \
        pdo_mysql \
        zip \
    ; \
    pecl install redis; \
    docker-php-ext-enable redis; \
    apt-mark auto '.*' > /dev/null; \
    apt-mark manual $savedAptMark; \
    ldd "$(php -r 'echo ini_get("extension_dir");')"/*.so \
        | awk '/=>/ { so = $(NF-1); if (index(so, "/usr/local/") == 1) { next }; gsub("^/(usr/)?", "", so); printf "*%s\n", so }' \
        | sort -u \
        | xargs -r dpkg-query --search \
        | cut -d: -f1 \
        | sort -u \
        | xargs -r apt-mark manual \
    ; \
    apt-get install -y --no-install-recommends \
        ca-certificates \
        curl \
        gzip \
        tar \
    ; \
    apt-get purge -y --auto-remove -o APT::AutoRemove::RecommendsImportant=false; \
    a2enmod rewrite headers expires deflate remoteip; \
    sed -i 's/Listen 80/Listen 8080/' /etc/apache2/ports.conf; \
    rm -rf /var/lib/apt/lists/* /tmp/pear

COPY --from=mysql:8.0-debian /usr/bin/mysqldump /usr/local/bin/mysqldump
COPY --from=mysql:8.0-debian /usr/bin/mysql /usr/local/bin/mysql
COPY docker/apache/000-default.conf /etc/apache2/sites-available/000-default.conf
COPY docker/apache/mpm_prefork.conf /etc/apache2/mods-available/mpm_prefork.conf
COPY docker/php/php.ini /usr/local/etc/php/conf.d/99-kimora.ini
COPY docker/mysql/client.cnf /etc/mysql/conf.d/99-kimora-client.cnf
COPY docker/entrypoint.sh /usr/local/bin/start-app
COPY docker/scripts/backup.sh /usr/local/bin/kimora-backup
COPY docker/scripts/restore.sh /usr/local/bin/kimora-restore
COPY docker/scripts/kimora-dump.sh /usr/local/bin/kimora-dump
COPY docker/scripts/kimora-client.sh /usr/local/bin/kimora-client

RUN sed -i 's/\r$//' /usr/local/bin/start-app /usr/local/bin/kimora-backup /usr/local/bin/kimora-restore /usr/local/bin/kimora-dump /usr/local/bin/kimora-client \
    && chmod 644 /etc/mysql/conf.d/99-kimora-client.cnf \
    && chmod +x /usr/local/bin/start-app /usr/local/bin/kimora-backup /usr/local/bin/kimora-restore /usr/local/bin/kimora-dump /usr/local/bin/kimora-client

WORKDIR /var/www/html

COPY --chown=www-data:www-data . .
COPY --from=vendor --chown=www-data:www-data /app/vendor ./vendor
COPY --from=assets --chown=www-data:www-data /app/public/build ./public/build

RUN set -eux; \
    rm -f bootstrap/cache/*.php; \
    mkdir -p /usr/local/share/kimora-storage-seed/public; \
    if [ -d storage/app/public/productos ]; then \
        cp -a storage/app/public/productos /usr/local/share/kimora-storage-seed/public/; \
    fi; \
    mkdir -p \
        storage/app/public \
        storage/app/private/database-backups \
        storage/app/private/image-originals \
        storage/app/private/image-migrations \
        storage/fonts \
        storage/framework/cache/data \
        storage/framework/sessions \
        storage/framework/views \
        storage/logs \
        bootstrap/cache \
    ; \
    rm -rf public/hot public/storage; \
    ln -s /var/www/html/storage/app/public /var/www/html/public/storage; \
    php artisan package:discover --ansi; \
    chown -R www-data:www-data storage bootstrap/cache /usr/local/share/kimora-storage-seed

ENV APACHE_RUN_DIR=/tmp \
    APACHE_LOCK_DIR=/tmp \
    APACHE_LOG_DIR=/tmp \
    APACHE_PID_FILE=/tmp/apache2.pid

EXPOSE 8080
USER www-data

CMD ["start-app", "web"]
