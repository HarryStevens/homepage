<?php
declare(strict_types=1);
ini_set('display_errors', '0');
umask(0077);
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
header("Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; frame-ancestors 'none'; frame-src 'self' https://www.harryjstevens.com; form-action 'self'; base-uri 'none'; object-src 'none'");
$local = PHP_SAPI === 'cli-server' && $_SERVER['REMOTE_ADDR'] === '127.0.0.1';
$origin = $local ? 'http://127.0.0.1:4186' : 'https://write.harryjstevens.com';
if ((!$local && ($_SERVER['HTTPS'] ?? '') !== 'on') ||
    $_SERVER['HTTP_HOST'] !== parse_url($origin, PHP_URL_HOST).($local ? ':4186' : '')) {
    http_response_code(403);
    exit;
}
if (!in_array(parse_url($_SERVER["REQUEST_URI"], PHP_URL_PATH), ["/", "/index.php"], true)) {
    http_response_code(404);
    exit;
}
const OFFICE = 'https://www.harryjstevens.com/';
const STORE = __DIR__.'/../private/';
function reply(array $result, int $code = 200): never {
    http_response_code($code);
    header('Content-Type: application/json');
    exit(json_encode($result, JSON_THROW_ON_ERROR));
}
function fail(string $message, int $code = 400): never {
    reply(['error'=>$message], $code);
}
function readData(string $path): array {
    return json_decode(file_get_contents($path), true, 12, JSON_THROW_ON_ERROR);
}
function storeData(string $path, array $data): void {
    $tmp = tempnam(STORE, 'write');
    $json = json_encode($data, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
    if (file_put_contents($tmp, $json) !== strlen($json) || !rename($tmp, $path))
        fail('Storage error. Keep this tab open and copy your work.', 500);
}
set_exception_handler(function(Throwable $e) { fail('Writing room unavailable. Check server settings.', 500); });
if (PHP_VERSION_ID < 80300 || !is_file(STORE.'config.json')) fail('Writing room locked.', 503);
$config = readData(STORE.'config.json');
ini_set('session.use_strict_mode','1');
ini_set('session.gc_maxlifetime','7200');
session_save_path(STORE);
session_name($local ? 'desk' : '__Host-desk');
session_set_cookie_params(['secure'=>!$local, 'httponly'=>true, 'samesite'=>'Strict', 'path'=>'/']);
session_start();
$loggedIn = ($_SESSION['expires'] ?? 0) > time() && ($_SESSION['hash'] ?? null) === $config['hash'];
$post = $_SERVER['REQUEST_METHOD'] === 'POST';
if ($post && ($_SERVER['HTTP_ORIGIN'] ?? '') !== $origin) fail('Invalid request origin.', 403);
$error = '';
if ($post && isset($_POST['password'])) {
    $lock = fopen(STORE.'login.lock','c');
    if (!flock($lock, LOCK_EX)) fail('Try again later.', 503);
    $file = STORE.'attempts.json';
    $attempts = array_filter(is_file($file) ? readData($file) : [], fn($t)=>$t > time()-600);
    if (count($attempts) >= 8) {
        http_response_code(429);
        $error = 'Too many attempts. Try again in ten minutes.';
    } elseif (is_string($_POST['password']) && password_verify($_POST['password'], $config['hash'])) {
        storeData($file, []);
        session_regenerate_id(true);
        $_SESSION = ['hash'=>$config['hash'], 'expires'=>time()+7200, 'entering'=>true];
        header('Location: /', true, 303);
        exit;
    } else {
        $attempts[] = time();
        storeData($file, array_values($attempts));
        $error = 'Incorrect password.';
    }
    fclose($lock);
}
if (!$post && isset($_GET['scene'])) {
    if (!$loggedIn) fail('Writing room locked.', 401);
    $scene = $_GET['scene'];
    if (!in_array($scene, ['wide', 'square', 'phone'], true)) fail('Unknown scene.', 404);
    session_write_close();
    header('Content-Type: image/webp');
    readfile(STORE.$scene.'.webp');
    exit;
}
if (!$post || $error) {
    if (!$loggedIn) {
        echo strtr(file_get_contents(STORE.'keypad.html'), [
            '{{office}}'=>OFFICE, '{{error}}'=>htmlspecialchars($error)
        ]);
    } elseif (isset($_GET['desktop'])) {
        echo strtr(file_get_contents(STORE.'desktop.html'), ['{{office}}'=>OFFICE]);
    } elseif (isset($_GET['admin'])) {
        readfile(STORE.'admin.html');
    } elseif (isset($_GET['editor'])) {
        readfile(STORE.'editor.html');
    } else {
        $entering = !empty($_SESSION['entering']);
        unset($_SESSION['entering']);
        echo strtr(file_get_contents(STORE.'inside.html'), [
            '{{office}}'=>OFFICE, '{{entering}}'=>$entering ? ' entering' : ''
        ]);
    }
    exit;
}
if (!$loggedIn) fail('Session expired. Sign in again in another tab, then resume editing.',401);
if (($_SERVER['CONTENT_TYPE'] ?? '') !== 'application/json') fail('Expected JSON.',415);
$action = $_GET['action'] ?? '';
// Background receipt polling is not activity by the author.
if (!in_array($action,['status','collectionStatus'],true)) $_SESSION['expires'] = time()+7200;
if ($action === 'logout') {
    $_SESSION = [];
    session_destroy();
    reply([]);
}
$raw = file_get_contents('php://input',false,null,0,12582913);
if (!$raw || strlen($raw)>12582912) fail('Reduce image sizes and retry.',413);
$data = json_decode($raw,true,12);
if (!is_array($data)) fail('Invalid document.');
function slug(string $value): string {
    if (!preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/D',$value) || strlen($value)>96 ||
        in_array($value,['how-i-built-a-twitter-bot-that-tweets-100-year-old-new-york-times-articles',
            'introducing-party-time-an-npm-package-for-converting-indian-political-party-names'],true))
        fail('Choose a different post URL.');
    return $value;
}
function github(string $path, bool $raw=false): array|string {
    $url = 'https://api.github.com/repos/HarryStevens/homepage/contents/'.$path;
    $ch = curl_init($url.'?ref=main');
    curl_setopt_array($ch,[
        CURLOPT_RETURNTRANSFER=>true, CURLOPT_TIMEOUT=>30, CURLOPT_USERAGENT=>'HarryStevens-writing-room',
        CURLOPT_HTTPHEADER=>[
            'Accept: application/vnd.github'.($raw?'.raw+json':'+json')]
    ]);
    $result = curl_exec($ch);
    $code = curl_getinfo($ch,CURLINFO_RESPONSE_CODE);
    if ($code === 404 && $path === 'posts') return [];
    if (!$result || $code < 200 || $code >= 300) fail("GitHub request failed ($code). Check the repository before retrying.",502);
    return $raw ? $result : json_decode($result,true,512,JSON_THROW_ON_ERROR);
}
// Only an explicitly confirmed snapshot enters the outbox. The runner replaces
// that file atomically with a receipt. Drafts are never read by the runner.
const OUTBOX = STORE.'outbox/';
function receipt(string $id): array {
    $path = OUTBOX.$id.'.json';
    if (!is_file($path)) return ['status'=>'draft'];
    $entry = readData($path);
    return array_intersect_key($entry, array_flip(['status','version','slug','commit']));
}
function lockOutbox() {
    if (!is_dir(OUTBOX)) fail('Publishing is disabled. Nothing was queued.');
    $lock = fopen(STORE.'outbox.lock','c');
    if (!flock($lock,LOCK_EX)) fail('Try again later.',503);
    return $lock;
}
const COLLECTIONS = ['blog', 'published', 'libraries'];
if ($action === 'collectionStatus') reply(receipt('collections'));
if ($action === 'collections') {
    // Only read public repository data. GitHub write access stays on Actions.
    $collections = $versions = $images = [];
    foreach (COLLECTIONS as $name) {
        $info = github('data/'.$name.'.json');
        $json = base64_decode($info['content'] ?? '', true);
        if (!$json || sha1('blob '.strlen($json)."\0".$json) !== $info['sha'])
            fail('Could not verify the site content. Try reloading.',502);
        $collections[$name] = json_decode($json, true, 12, JSON_THROW_ON_ERROR);
        $versions[$name] = $info['sha'];
    }
    foreach (github('img') as $item) {
        if ($item['type'] === 'file' && preg_match('/^img\/[a-z0-9_][a-z0-9_.-]*\.(gif|jpe?g|png|webp)$/iD', $item['path']))
            $images[] = $item['path'];
    }
    $path = OUTBOX.'collections.json';
    $entry = is_file($path) ? readData($path) : ['status'=>'draft'];
    $receipt = array_intersect_key($entry, array_flip(['status','commit']));
    $result = compact('collections','versions','images','receipt') + ['enabled'=>is_dir(OUTBOX)];
    if (in_array($receipt['status'],['invalid','conflict'],true))
        $result['rejected'] = array_intersect_key($entry, array_flip(['collections','versions','uploads']));
    reply($result);
}
if ($action === 'publishCollections') {
    if (($data['confirm'] ?? false) !== true) fail('Publish confirmation required.');
    $collections = $data['collections'] ?? null;
    $versions = $data['versions'] ?? null;
    if (!$collections || !is_array($collections) || !is_array($versions) || count($collections) !== count($versions))
        fail('Choose the collections to publish.');
    foreach ($collections as $name=>$rows) {
        if (!in_array($name,COLLECTIONS,true) || !is_array($rows) || !array_is_list($rows) ||
            !count($rows) || count($rows)>500 || !is_string($versions[$name] ?? null) ||
            !preg_match('/^[a-f0-9]{40}$/D',$versions[$name]))
            fail('Invalid collection or version.');
    }
    $batch = ['status'=>'queued','collections'=>$collections,'versions'=>$versions];
    $uploads = $data['uploads'] ?? [];
    if (!is_array($uploads) || count($uploads)>8) fail('Upload up to eight clip images at once.');
    if ($uploads) {
        $used = array_column($collections['published'] ?? [], 'img');
        $bytes = 0;
        foreach ($uploads as $path=>$url) {
            if (!in_array($path,$used,true) || !is_string($url) ||
                !preg_match('/^data:(image\/(jpeg|png|webp|gif));base64,/', $url, $header))
                fail('Choose a JPEG, PNG, WebP or GIF for a clip.');
            $image = base64_decode(substr($url,strlen($header[0])),true);
            if (!$image || $path !== 'img/clip-'.hash('sha256',$image).'.webp')
                fail('The image did not upload correctly. Choose the file again.');
            $bytes += strlen($image);
            if ($bytes > 6*1024*1024) fail('Keep new clip images under 6 MiB in total.',413);
            $info = @getimagesizefromstring($image);
            if (!$info || $info['mime'] !== $header[1] || $info[0]*$info[1] > 24000000)
                fail('Choose a valid image up to 24 megapixels.');
        }
        $batch['uploads'] = $uploads;
    }
    // One immutable batch for the whole site. Actions checks each field and
    // file revision before it can advance main.
    $lock = lockOutbox();
    if (receipt('collections')['status'] === 'queued') fail('Site changes are already queued.',409);
    storeData(OUTBOX.'collections.json', $batch);
    reply(['status'=>'queued']);
}
if ($action === 'list') {
    $drafts = [];
    foreach (glob(STORE.'draft-*.json') as $file) {
        $item = readData($file);
        $drafts[] = ['id'=>$item['id'],'title'=>$item['title'] ?: 'Untitled','time'=>filemtime($file)];
    }
    usort($drafts,fn($a,$b)=>$b['time'] <=> $a['time']);
    reply(['drafts'=>$drafts, 'posts'=>[], 'enabled'=>is_dir(OUTBOX)]);
}
if ($action === 'published') {
    $posts = [];
    foreach (github('posts') as $entry) {
        if (preg_match('/^([a-z0-9-]+)\.json$/D',$entry['name'],$matches))
            $posts[] = ['id'=>$matches[1],'title'=>$matches[1]];
    }
    reply(['posts'=>$posts]);
}
$id = $data['id'] ?? '';
if ($action === 'open' && ($data['source'] ?? '') === 'posts') {
    $path = 'posts/'.slug($id).'.json';
    $info = github($path);
    $json = github($path,true);
    if (sha1('blob '.strlen($json)."\0".$json) !== $info['sha']) fail('Post changed. Try again.',409);
    $item = json_decode($json,true,12,JSON_THROW_ON_ERROR);
    reply(['editing'=>$id,'version'=>$info['sha']] + $item);
}
if (!preg_match('/^[a-f0-9-]{36}$/D',$id)) fail('Invalid draft.');
$file = STORE.'draft-'.$id.'.json';
if ($action === 'status') reply(receipt($id));
if ($action === 'open') {
    $draft = readData($file);
    $last = receipt($id);
    if ($last['status'] === 'submitted') {
        $draft['editing'] = $last['slug'];
        $draft['version'] = $last['version'];
    }
    reply($draft);
}
foreach (['title','slug','date','html'] as $key) if (!is_string($data[$key] ?? null)) fail('Invalid post.');
if ($action === 'save') {
    storeData($file,$data);
    reply([]);
}
if ($action !== 'publish' || ($data['confirm'] ?? false) !== true) fail('Publish confirmation required.');
$name = slug($data['slug']);
if (!trim($data['title']) || strlen($data['title'])>250 || !trim($data['html']) ||
    !preg_match('/^\d{4}-\d\d-\d\d$/D',$data['date']) ||
    date('Y-m-d',strtotime($data['date'])) !== $data['date']) fail('Check the title, body and date.');
$document = array_intersect_key($data,array_flip(['title','date','slug','html']));
$lock = lockOutbox();
$last = receipt($id);
if ($last['status'] === 'queued') fail('This draft is already queued.',409);
$version = $data['version'] ?? null;
if ($last['status'] === 'submitted' && $last['version'] !== $version)
    fail('Reopen this draft to load its latest version.',409);
if (isset($data['editing']) || $version !== null) {
    if (($data['editing'] ?? '') !== $name || !preg_match('/^[a-f0-9]{40}$/D',$version ?? ''))
        fail('Keep the existing URL when editing a post.');
}
storeData(OUTBOX.$id.'.json', ['status'=>'queued','post'=>$document,'version'=>$version]);
reply(['status'=>'queued']);
