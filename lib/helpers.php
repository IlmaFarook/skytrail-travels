<?php

function body() {
    $data = json_decode(file_get_contents('php://input'), true);
    if (is_array($data)) {
        return $data;
    }
    return [];
}

function json_response($data, $status = 200) {
    http_response_code($status);
    header('Content-Type: application/json');
    echo json_encode($data);
    exit;
}

function is_valid_email($email) {
    if (!is_string($email) || strlen($email) > rule('emailMax')) {
        return false;
    }
    // PHP's own check, plus a dot in the domain (it lets "me@localhost" through)
    return filter_var($email, FILTER_VALIDATE_EMAIL) !== false && strpos(substr($email, strrpos($email, '@')), '.') !== false;
}

// spaces, dots, dashes and brackets are ignored: "+94 77 165 4746" is fine
function is_valid_phone($phone) {
    if (!is_string($phone)) {
        return false;
    }
    return preg_match('#' . rule('phonePattern') . '#', preg_replace('/[\s().-]/', '', $phone)) === 1;
}

function is_valid_name($name) {
    return text_ok($name, rule('nameMin'), rule('nameMax'))
        && preg_match('#' . rule('namePattern') . '#u', trim($name)) === 1;
}

function is_strong_password($password) {
    if (strlen($password) < rule('passwordMinLength') || strlen($password) > rule('passwordMaxLength')) {
        return false;
    }
    return preg_match('/[A-Za-z]/', $password) && preg_match('/[0-9]/', $password);
}

function text_ok($value, $min, $max) {
    if (!is_string($value)) {
        return false;
    }
    $len = mb_strlen(trim($value));
    return $len >= $min && $len <= $max;
}

// The logged-in user, or null. The account is read again on every request, so a customer
// that staff switched off, or whose role changed, is not served from an old session.
function current_user() {
    if (empty($_SESSION['user'])) {
        return null;
    }
    $stmt = get_db()->prepare('SELECT role, is_active FROM users WHERE id = ?');
    $stmt->execute([$_SESSION['user']['id']]);
    $row = $stmt->fetch();
    if (!$row || !$row['is_active']) {
        unset($_SESSION['user']);
        return null;
    }
    $_SESSION['user']['role'] = $row['role'];
    return $_SESSION['user'];
}

function require_auth() {
    $user = current_user();
    if (!$user) {
        json_response(['error' => t('auth.login_required')], 401);
    }
    return $user;
}

function require_admin() {
    $user = current_user();
    if (!$user || $user['role'] !== 'admin') {
        json_response(['error' => t('auth.admin_required')], 403);
    }
    return $user;
}

function security_headers() {
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
}

function csp_header() {
    header("Content-Security-Policy: default-src 'self'; script-src 'self'; "
        . "style-src 'self'; font-src 'self'; "
        . "img-src 'self' data:; frame-src https://www.openstreetmap.org; connect-src 'self'; "
        . "base-uri 'self'; form-action " . payment_form_targets() . "; frame-ancestors 'none'");
}

// A value from the address (?key=value) as plain text. Things like ?key[]=x give ''.
function query_text($key, $max = 100) {
    $value = isset($_GET[$key]) ? $_GET[$key] : '';
    return is_string($value) ? mb_substr($value, 0, $max) : '';
}

// Escapes % and _ so a visitor's text is matched literally in a LIKE (use with ESCAPE '\\').
function like_pattern($text) {
    return '%' . addcslashes($text, '%_\\') . '%';
}

function attach_photo(&$row, $image_key = 'photo_image') {
    $photo = null;
    if (!empty($row[$image_key])) {
        $photo = [
            'image' => $row[$image_key],
            'alt' => $row['photo_alt'],
            'author' => $row['photo_author'],
            'license' => $row['photo_license'],
            'licenseUrl' => $row['photo_license_url'],
            'source' => $row['photo_source'],
        ];
    }
    foreach ([$image_key, 'photo_alt', 'photo_author', 'photo_license', 'photo_license_url', 'photo_source'] as $key) {
        unset($row[$key]);
    }
    $row['photo'] = $photo;
}
