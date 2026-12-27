<?php
/**
 * Generate a config.php snippet with a bcrypt/argon password hash and random token secret.
 * Usage: php scripts/hash-password.php "your-username" "your-password"
 */
if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("CLI only.\n");
}

$username = $argv[1] ?? null;
$password = $argv[2] ?? null;

if (!$username || !$password) {
    fwrite(STDERR, "Usage: php scripts/hash-password.php <username> <password>\n");
    exit(1);
}

$hash = password_hash($password, PASSWORD_DEFAULT);
$secret = bin2hex(random_bytes(32));

echo "<?php\n";
echo "return [\n";
echo "    'username' => " . var_export($username, true) . ",\n";
echo "    'password_hash' => " . var_export($hash, true) . ",\n";
echo "    'token_secret' => " . var_export($secret, true) . ",\n";
echo "    'token_ttl_seconds' => 60 * 60 * 24 * 90, // 90 days\n";
echo "    'dex_file' => __DIR__ . '/dex.json',\n";
echo "    'throttle_file' => __DIR__ . '/.login_throttle.json',\n";
echo "    'max_failed_attempts' => 8,\n";
echo "    'lockout_seconds' => 300,\n";
echo "];\n";
