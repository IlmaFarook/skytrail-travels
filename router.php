<?php

date_default_timezone_set('Asia/Colombo');

require __DIR__ . '/db.php';
require __DIR__ . '/lib/lang.php';
require_once __DIR__ . '/lib/rules.php';
require __DIR__ . '/lib/helpers.php';
require __DIR__ . '/lib/payments.php';
require __DIR__ . '/lib/currency.php';
require __DIR__ . '/lib/site.php';
require __DIR__ . '/lib/seo.php';
require __DIR__ . '/lib/prerender.php';
require __DIR__ . '/lib/backup.php';
require __DIR__ . '/lib/notice.php';

$uri = urldecode((string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
if (strpos($uri, "\0") !== false) { // a null byte is never part of a real address
    http_response_code(400);
    exit;
}
if (is_file(__DIR__ . '/public' . $uri)) {
    return false;
}

security_headers();

// behind Render the site is served over HTTPS, so the cookie should never travel over plain HTTP
$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
    || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
session_set_cookie_params([
    'lifetime' => 60 * 60 * 4,
    'path' => '/',
    'secure' => $https,
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_start();

$path = rtrim($uri, '/');
if ($path === '') {
    $path = '/';
}
$method = $_SERVER['REQUEST_METHOD'];
$db = get_db();
daily_backup();

if ($path === '/robots.txt') {
    show_robots();
    exit;
}
if ($path === '/sitemap.xml') {
    show_sitemap($db);
    exit;
}

// a missing script, style, font or image is a plain 404, never the React page
// (a browser would try to run the page as a script and fail with a confusing error)
if (preg_match('#^/(assets|images|fonts)/#', $path)) {
    http_response_code(404);
    if (($_SERVER['HTTP_SEC_FETCH_DEST'] ?? '') === 'document' || strpos($_SERVER['HTTP_ACCEPT'] ?? '', 'text/html') === 0) {
        notice_not_found();
    }
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Not found';
    exit;
}

require __DIR__ . '/routes/gateway.php';

if (strpos($path, '/api/') !== 0) {
    $meta = get_page_meta($path, $db);
    if ($meta === null) {
        http_response_code(404);
        $meta = [
            'title' => t('meta.not_found.title'),
            'description' => t('meta.not_found.description'),
            'noindex' => true,
            'jsonld' => null,
        ];
    }
    show_page($meta, $path, prerender_page($path, $db));
    exit;
}

require __DIR__ . '/routes/public.php';
require __DIR__ . '/routes/auth.php';
require __DIR__ . '/routes/bookings.php';
require __DIR__ . '/routes/payments.php';
require __DIR__ . '/routes/admin.php';

json_response(['error' => t('error.not_found')], 404);
