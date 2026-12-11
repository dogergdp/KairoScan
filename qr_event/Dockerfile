# syntax=docker/dockerfile:1

# -----------------------------------------------------------------------------
# Stage 1: Build PHP vendor dependencies & Vite/Wayfinder frontend assets
# -----------------------------------------------------------------------------
FROM php:8.4-fpm-alpine AS builder

WORKDIR /var/www/html

RUN apk add --no-cache \
    bash \
    curl \
    git \
    unzip \
    nodejs \
    npm \
    icu-dev \
    gmp-dev \
    libpng-dev \
    libjpeg-turbo-dev \
    freetype-dev \
    libwebp-dev \
    libzip-dev \
    postgresql-dev \
    sqlite-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp \
    && docker-php-ext-install -j$(nproc) \
        pdo_pgsql \
        pdo_mysql \
        pdo_sqlite \
        gd \
        intl \
        bcmath \
        gmp \
        zip \
        opcache

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# Install PHP dependencies first for better layer caching
COPY composer.json composer.lock ./
RUN composer install \
    --no-dev \
    --prefer-dist \
    --no-interaction \
    --no-progress \
    --no-scripts \
    --optimize-autoloader

# Install Node dependencies
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Copy full application source
COPY . .

# Prepare writable directories and generate Wayfinder + Vite production assets
RUN mkdir -p storage/framework/cache storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && DB_CONNECTION=sqlite DB_DATABASE=:memory: CACHE_STORE=array SESSION_DRIVER=array php artisan package:discover --ansi \
    && APP_ENV=production APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= DB_CONNECTION=sqlite DB_DATABASE=:memory: CACHE_STORE=array SESSION_DRIVER=array npm run build

# Install a slim standalone node_modules containing only socket.io for runtime
RUN mkdir -p /socket-runtime \
    && cd /socket-runtime \
    && npm init -y >/dev/null 2>&1 \
    && npm install --omit=dev --no-audit --no-fund socket.io@^4.8.1

# -----------------------------------------------------------------------------
# Stage 2: Slim production runtime (Cloud Run, Render, and J2900 VPS ready)
# -----------------------------------------------------------------------------
FROM php:8.4-fpm-alpine AS runtime

WORKDIR /var/www/html

RUN apk add --no-cache \
    bash \
    nginx \
    supervisor \
    nodejs \
    gettext \
    icu-libs \
    gmp \
    libpng \
    libjpeg-turbo \
    freetype \
    libwebp \
    libzip \
    libpq \
    sqlite-libs \
    icu-dev \
    gmp-dev \
    libpng-dev \
    libjpeg-turbo-dev \
    freetype-dev \
    libwebp-dev \
    libzip-dev \
    postgresql-dev \
    sqlite-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp \
    && docker-php-ext-install -j$(nproc) \
        pdo_pgsql \
        pdo_mysql \
        pdo_sqlite \
        gd \
        intl \
        bcmath \
        gmp \
        zip \
        opcache \
    && apk del --no-cache \
        icu-dev \
        gmp-dev \
        libpng-dev \
        libjpeg-turbo-dev \
        freetype-dev \
        libwebp-dev \
        libzip-dev \
        postgresql-dev \
        sqlite-dev

# Copy application & built assets
COPY --from=builder /var/www/html /var/www/html
RUN rm -rf /var/www/html/node_modules
COPY --from=builder /socket-runtime/node_modules /var/www/html/node_modules

# Copy PHP, Nginx, Supervisor, and entrypoint configs
COPY docker/php/opcache.ini /usr/local/etc/php/conf.d/opcache.ini
COPY docker/php/www.conf /usr/local/etc/php-fpm.d/zz-kairoscan.conf
COPY docker/nginx.conf.template /etc/nginx/http.d/default.conf.template
COPY docker/supervisord.conf /etc/supervisor/conf.d/supervisord.conf
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh

RUN sed -i 's/\r$//' /usr/local/bin/entrypoint.sh \
    && chmod +x /usr/local/bin/entrypoint.sh \
    && mkdir -p /run/nginx /var/log/supervisor storage/app/public storage/framework/cache storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && chown -R www-data:www-data storage bootstrap/cache

ENV PORT=8080 \
    APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr \
    SOCKET_IO_PORT=6002 \
    SOCKET_IO_HOST=127.0.0.1 \
    SOCKET_IO_SERVER_URL=http://127.0.0.1:6002 \
    RUN_MIGRATIONS=true \
    RUN_SCHEDULER=true

EXPOSE 8080

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
