<?php
if (PHP_SAPI !== 'cli' || PHP_VERSION_ID < 80300) exit("Use PHP 8.3 or newer in Terminal.\n");
umask(0077);
function prompt(string $label): string {
    echo $label;
    system('stty -echo', $status);
    if ($status) exit("Use an interactive terminal.\n");
    try { return rtrim(fgets(STDIN), "\r\n"); }
    finally { system('stty echo'); echo "\n"; }
}
$password = prompt('New writing room password (16–72 bytes): ');
if (strlen($password) < 16 || strlen($password)>72 || $password !== prompt('Repeat password: '))
    exit("Check password length and match. Nothing saved.\n");
$token = prompt('GitHub token (leave empty to test drafts only): ');
$settings = ['hash'=>password_hash($password, PASSWORD_DEFAULT), 'token'=>$token];
$tmp = tempnam(__DIR__, 'config');
if (!file_put_contents($tmp, json_encode($settings, JSON_THROW_ON_ERROR)) ||
    !rename($tmp, __DIR__.'/config.json')) exit("Could not save settings.\n");
echo "Writing room configured.\n";
