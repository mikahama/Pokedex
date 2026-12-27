<?php
declare(strict_types=1);

/**
 * Simple single-user Pokédex API.
 *
 * Actions (via ?action=...):
 *   GET  ?action=dex     - Public read-only access to dex.json
 *   GET  ?action=me      - Returns authentication status
 *   POST ?action=login   - Verify username/password, issue HMAC token + HttpOnly cookie
 *   POST ?action=logout  - Clear auth cookie
 *   POST ?action=update  - Authenticated delta ops ({ ops: [{ slug, caught }] }) or full replace ({ caught: [...] })
 */

const COOKIE_NAME = 'pokedex_auth';
const SLUG_PATTERN = '/^[a-z0-9-]+$/';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('X-Content-Type-Options: nosniff');

function json_response(int $status, array $payload): never {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function load_config(): array {
    $path = __DIR__ . '/config.php';
    if (!is_file($path)) {
        json_response(500, ['error' => 'Server not configured. Copy config.php.example to config.php.']);
    }
    $cfg = require $path;
    if (!is_array($cfg)) {
        json_response(500, ['error' => 'Invalid config.php format.']);
    }
    return array_merge([
        'username' => '',
        'password_hash' => '',
        'token_secret' => '',
        'token_ttl_seconds' => 60 * 60 * 24 * 90,
        'dex_file' => __DIR__ . '/dex.json',
        'throttle_file' => __DIR__ . '/.login_throttle.json',
        'max_failed_attempts' => 8,
        'lockout_seconds' => 300,
    ], $cfg);
}

function read_json_body(): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        json_response(400, ['error' => 'Invalid JSON body.']);
    }
    return $data;
}

function b64url_encode(string $bytes): string {
    return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
}

function b64url_decode(string $text): ?string {
    $pad = strlen($text) % 4;
    if ($pad > 0) {
        $text .= str_repeat('=', 4 - $pad);
    }
    $decoded = base64_decode(strtr($text, '-_', '+/'), true);
    return $decoded === false ? null : $decoded;
}

function signing_key(array $cfg): string {
    // Mixing password_hash into the HMAC key automatically invalidates existing tokens on password change.
    return hash('sha256', (string)$cfg['token_secret'] . '|' . (string)$cfg['password_hash'], true);
}

function issue_token(array $cfg): array {
    $exp = time() + (int)$cfg['token_ttl_seconds'];
    $payload = json_encode([
        'u' => (string)$cfg['username'],
        'exp' => $exp,
    ], JSON_UNESCAPED_SLASHES);
    $encoded = b64url_encode($payload ?: '{}');
    $sig = b64url_encode(hash_hmac('sha256', $encoded, signing_key($cfg), true));
    return [
        'token' => $encoded . '.' . $sig,
        'expiresAt' => gmdate('c', $exp),
        'exp' => $exp,
    ];
}

function extract_token(): ?string {
    $auth = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if ($auth === '' && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        if (is_array($headers)) {
            foreach ($headers as $k => $v) {
                if (strtolower($k) === 'authorization') {
                    $auth = (string)$v;
                    break;
                }
            }
        }
    }
    if (preg_match('/^Bearer\s+(.+)$/i', trim($auth), $m)) {
        return trim($m[1]);
    }
    if (!empty($_COOKIE[COOKIE_NAME]) && is_string($_COOKIE[COOKIE_NAME])) {
        return $_COOKIE[COOKIE_NAME];
    }
    return null;
}

function verify_token(array $cfg, ?string $token): ?string {
    if (!$token) {
        return null;
    }
    $parts = explode('.', $token);
    if (count($parts) !== 2) {
        return null;
    }
    [$encoded, $sig] = $parts;
    $expected = b64url_encode(hash_hmac('sha256', $encoded, signing_key($cfg), true));
    if (!hash_equals($expected, $sig)) {
        return null;
    }
    $json = b64url_decode($encoded);
    if ($json === null) {
        return null;
    }
    $data = json_decode($json, true);
    if (!is_array($data)) {
        return null;
    }
    $exp = isset($data['exp']) ? (int)$data['exp'] : 0;
    $user = isset($data['u']) ? (string)$data['u'] : '';
    if ($exp < time() || !hash_equals((string)$cfg['username'], $user)) {
        return null;
    }
    return $user;
}

function is_https(): bool {
    if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
        return true;
    }
    if (!empty($_SERVER['HTTP_X_FORWARDED_PROTO']) && strtolower((string)$_SERVER['HTTP_X_FORWARDED_PROTO']) === 'https') {
        return true;
    }
    return false;
}

function set_auth_cookie(string $token, int $exp): void {
    setcookie(COOKIE_NAME, $token, [
        'expires' => $exp,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => is_https(),
    ]);
}

function clear_auth_cookie(): void {
    setcookie(COOKIE_NAME, '', [
        'expires' => time() - 3600,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => is_https(),
    ]);
}

function normalize_dex(mixed $raw): array {
    $caught = [];
    if (is_array($raw) && isset($raw['caught']) && is_array($raw['caught'])) {
        foreach ($raw['caught'] as $item) {
            if (is_string($item) && preg_match(SLUG_PATTERN, $item)) {
                $caught[$item] = true;
            }
        }
    }
    $list = array_keys($caught);
    sort($list, SORT_STRING);
    return [
        'format' => 'pokeapi-slugs-v1',
        'updatedAt' => is_array($raw) && isset($raw['updatedAt']) && is_string($raw['updatedAt']) ? $raw['updatedAt'] : null,
        'revision' => is_array($raw) && isset($raw['revision']) ? max(0, (int)$raw['revision']) : 0,
        'caught' => $list,
    ];
}

function read_dex_file(string $path): array {
    if (!is_file($path)) {
        return [
            'format' => 'pokeapi-slugs-v1',
            'updatedAt' => null,
            'revision' => 0,
            'caught' => [],
        ];
    }
    $raw = file_get_contents($path);
    if ($raw === false) {
        json_response(500, ['error' => 'Failed to read dex.json.']);
    }
    $decoded = json_decode($raw, true);
    return normalize_dex($decoded);
}

function update_dex_atomic(string $path, callable $mutator): array {
    $dir = dirname($path);
    if (!is_dir($dir) || !is_writable($dir)) {
        json_response(500, ['error' => 'Server data directory is not writable.']);
    }

    $lockPath = $path . '.lock';
    $lock = fopen($lockPath, 'c+');
    if ($lock === false) {
        json_response(500, ['error' => 'Could not acquire lock file.']);
    }

    try {
        if (!flock($lock, LOCK_EX)) {
            json_response(500, ['error' => 'Could not lock dex.json.']);
        }

        $current = read_dex_file($path);
        $nextCaught = $mutator($current['caught']);
        $unique = [];
        foreach ($nextCaught as $slug) {
            if (is_string($slug) && preg_match(SLUG_PATTERN, $slug)) {
                $unique[$slug] = true;
            }
        }
        $sorted = array_keys($unique);
        sort($sorted, SORT_STRING);

        $updated = [
            'format' => 'pokeapi-slugs-v1',
            'updatedAt' => gmdate('Y-m-d\TH:i:s.000\Z'),
            'revision' => (int)$current['revision'] + 1,
            'caught' => $sorted,
        ];

        $tmpPath = $path . '.tmp.' . bin2hex(random_bytes(4));
        $encoded = json_encode($updated, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n";
        if (file_put_contents($tmpPath, $encoded, LOCK_EX) === false) {
            json_response(500, ['error' => 'Failed to write temporary dex file.']);
        }
        @chmod($tmpPath, 0644);
        if (!rename($tmpPath, $path)) {
            @unlink($tmpPath);
            json_response(500, ['error' => 'Failed to replace dex.json.']);
        }

        return $updated;
    } finally {
        flock($lock, LOCK_UN);
        fclose($lock);
    }
}

function check_throttle(array $cfg, string $ip): array {
    $file = (string)$cfg['throttle_file'];
    $data = [];
    if (is_file($file)) {
        $raw = @file_get_contents($file);
        $decoded = $raw ? json_decode($raw, true) : null;
        if (is_array($decoded)) {
            $data = $decoded;
        }
    }
    $now = time();
    $entry = $data[$ip] ?? ['count' => 0, 'until' => 0];
    if (($entry['until'] ?? 0) > $now) {
        return ['blocked' => true, 'retryAfter' => $entry['until'] - $now, 'data' => $data];
    }
    return ['blocked' => false, 'retryAfter' => 0, 'data' => $data];
}

function record_login_result(array $cfg, string $ip, bool $success, array $data): void {
    $file = (string)$cfg['throttle_file'];
    $now = time();
    if ($success) {
        unset($data[$ip]);
    } else {
        $entry = $data[$ip] ?? ['count' => 0, 'until' => 0];
        if (($entry['until'] ?? 0) <= $now && ($entry['count'] ?? 0) >= (int)$cfg['max_failed_attempts']) {
            $entry['count'] = 0;
        }
        $entry['count'] = (int)$entry['count'] + 1;
        if ($entry['count'] >= (int)$cfg['max_failed_attempts']) {
            $entry['until'] = $now + (int)$cfg['lockout_seconds'];
        }
        $data[$ip] = $entry;
    }
    // Prune stale entries
    foreach ($data as $k => $v) {
        if (!is_array($v) || (($v['until'] ?? 0) > 0 && $v['until'] < $now - 3600)) {
            unset($data[$k]);
        }
    }
    @file_put_contents($file, json_encode($data), LOCK_EX);
}

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$action = strtolower(trim((string)($_GET['action'] ?? 'dex')));

if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($action === 'dex') {
    if ($method !== 'GET') {
        json_response(405, ['error' => 'Method not allowed.']);
    }
    $dexFile = __DIR__ . '/dex.json';
    if (is_file(__DIR__ . '/config.php')) {
        $cfg = require __DIR__ . '/config.php';
        if (is_array($cfg) && !empty($cfg['dex_file'])) {
            $dexFile = (string)$cfg['dex_file'];
        }
    }
    json_response(200, read_dex_file($dexFile));
}

$cfg = load_config();

if ($action === 'me') {
    if ($method !== 'GET') {
        json_response(405, ['error' => 'Method not allowed.']);
    }
    $user = verify_token($cfg, extract_token());
    if ($user === null) {
        json_response(200, ['authenticated' => false]);
    }
    json_response(200, ['authenticated' => true, 'username' => $user]);
}

if ($action === 'login') {
    if ($method !== 'POST') {
        json_response(405, ['error' => 'Method not allowed.']);
    }
    if (
        $cfg['username'] === '' ||
        str_starts_with((string)$cfg['password_hash'], '$2y$10$REPLACE') ||
        str_starts_with((string)$cfg['token_secret'], 'REPLACE_')
    ) {
        json_response(500, ['error' => 'Please configure username, password_hash, and token_secret in config.php.']);
    }

    $ip = (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown');
    $throttle = check_throttle($cfg, $ip);
    if ($throttle['blocked']) {
        json_response(429, [
            'error' => 'Too many failed attempts. Please try again later.',
            'retryAfter' => $throttle['retryAfter'],
        ]);
    }

    $body = read_json_body();
    $username = trim((string)($body['username'] ?? ''));
    $password = (string)($body['password'] ?? '');

    $userOk = hash_equals((string)$cfg['username'], $username);
    $passOk = password_verify($password, (string)$cfg['password_hash']);

    if (!$userOk || !$passOk) {
        record_login_result($cfg, $ip, false, $throttle['data']);
        usleep(250000);
        json_response(401, ['error' => 'Invalid username or password.']);
    }

    record_login_result($cfg, $ip, true, $throttle['data']);
    $issued = issue_token($cfg);
    set_auth_cookie($issued['token'], $issued['exp']);

    json_response(200, [
        'authenticated' => true,
        'username' => (string)$cfg['username'],
        'token' => $issued['token'],
        'expiresAt' => $issued['expiresAt'],
    ]);
}

if ($action === 'logout') {
    if ($method !== 'POST') {
        json_response(405, ['error' => 'Method not allowed.']);
    }
    clear_auth_cookie();
    json_response(200, ['ok' => true]);
}

if ($action === 'update') {
    if ($method !== 'POST') {
        json_response(405, ['error' => 'Method not allowed.']);
    }
    $user = verify_token($cfg, extract_token());
    if ($user === null) {
        json_response(401, ['error' => 'Authentication required.']);
    }

    $body = read_json_body();

    if (isset($body['ops']) && is_array($body['ops'])) {
        $ops = [];
        foreach ($body['ops'] as $op) {
            if (!is_array($op)) {
                continue;
            }
            $slug = isset($op['slug']) ? (string)$op['slug'] : '';
            if (!preg_match(SLUG_PATTERN, $slug) || !array_key_exists('caught', $op)) {
                json_response(400, ['error' => 'Invalid op entry. Expected { slug, caught }.']);
            }
            $ops[] = ['slug' => $slug, 'caught' => (bool)$op['caught']];
        }
        $updated = update_dex_atomic((string)$cfg['dex_file'], function (array $current) use ($ops): array {
            $set = array_fill_keys($current, true);
            foreach ($ops as $op) {
                if ($op['caught']) {
                    $set[$op['slug']] = true;
                } else {
                    unset($set[$op['slug']]);
                }
            }
            return array_keys($set);
        });
        json_response(200, $updated);
    }

    if (isset($body['caught']) && is_array($body['caught'])) {
        $incoming = [];
        foreach ($body['caught'] as $slug) {
            if (!is_string($slug) || !preg_match(SLUG_PATTERN, $slug)) {
                json_response(400, ['error' => 'Invalid slug in caught array.']);
            }
            $incoming[] = $slug;
        }
        $updated = update_dex_atomic((string)$cfg['dex_file'], fn () => $incoming);
        json_response(200, $updated);
    }

    json_response(400, ['error' => 'Expected either { ops: [...] } or { caught: [...] }.']);
}

json_response(404, ['error' => 'Unknown action.']);
