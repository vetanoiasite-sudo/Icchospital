<?php
declare(strict_types=1);

/**
 * Seeds MySQL from the content exported from WordPress (database/seed/data.json)
 * plus the structured page sections (database/seed/content.json).
 *
 *   php -d extension=pdo_mysql database/seed.php
 *
 * Reads DB credentials from backend/.env. Safe to re-run: it clears and refills the content tables.
 * Admin account: ADMIN_USER / ADMIN_PASS from .env (a random password is generated & printed if unset).
 */
require dirname(__DIR__) . '/backend/config/bootstrap.php';

$data = json_decode(file_get_contents(__DIR__ . '/seed/data.json'), true, 512, JSON_THROW_ON_ERROR);
$content = json_decode(file_get_contents(__DIR__ . '/seed/content.json'), true, 512, JSON_THROW_ON_ERROR);
$db = Database::pdo();
$j = fn($v) => json_encode($v, JSON_UNESCAPED_UNICODE);
$date = fn(?string $d) => $d ? date('Y-m-d H:i:s', strtotime($d)) : null;

$db->beginTransaction();
try {
    foreach (['doctor_specialty', 'doctors', 'specialties', 'page_sections', 'pages', 'menu_items', 'menus', 'settings', 'testimonials', 'partners'] as $t) {
        $db->exec("DELETE FROM `{$t}`");
    }

    // settings
    foreach ($content['settings'] as $k => $v) {
        Setting::set($k, $v);
    }
    Setting::set('booking', $content['booking']);
    Setting::set('newsletter', $content['sections']['home']['newsletter']);

    // menus
    foreach ($content['menus'] as $slug => $m) {
        $db->prepare('INSERT INTO menus (slug, name) VALUES (?, ?)')->execute([$slug, $m['name']]);
        $mid = (int) $db->lastInsertId();
        foreach ($m['items'] as $i => [$label, $url]) {
            $db->prepare('INSERT INTO menu_items (menu_id, label, url, position) VALUES (?, ?, ?, ?)')->execute([$mid, $label, $url, $i]);
        }
    }

    // pages + sections
    foreach ($data['pages'] as $p) {
        $db->prepare('INSERT INTO pages (wp_id, page_key, slug, template, language, title, seo_title, seo_description, blocks, published_at)
                      VALUES (?,?,?,?,?,?,?,?,?,?)')->execute([
            $p['wp_id'], $p['key'], $p['slug'], $p['template'], $p['language'], $p['title'],
            $p['seo_title'], $p['seo_description'] ?: null, $p['blocks'] ? $j($p['blocks']) : null, $date($p['published']),
        ]);
        $pid = (int) $db->lastInsertId();
        $key = $p['template'] === 'landing' ? 'home' : $p['template'];
        $pos = 0;
        foreach ($content['sections'][$key] ?? [] as $sk => $sd) {
            Page::saveSection($pid, $sk, $sd, $pos++);
        }
    }

    // specialties
    $specMap = [];
    foreach ($data['specialties'] as $i => $s) {
        $db->prepare('INSERT INTO specialties (wp_id, slug, name, position) VALUES (?,?,?,?)')->execute([$s['wp_id'], $s['slug'], $s['name'], $i]);
        $specMap[$s['wp_id']] = (int) $db->lastInsertId();
    }

    // doctors (kept in original WordPress order: newest first, as on the live site)
    foreach ($data['doctors'] as $i => $d) {
        $db->prepare('INSERT INTO doctors (wp_id, slug, name, specialty_summary, image, bio, stats, sections, seo_description, featured, status, position, published_at)
                      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')->execute([
            $d['wp_id'], $d['slug'], $d['name'], $d['specialty_summary'], $d['image'], $d['bio'],
            $j($d['stats']), $j($d['sections']), $d['seo_description'] ?: null, $i < 4 ? 1 : 0, 'publish', $i, $date($d['published']),
        ]);
        $did = (int) $db->lastInsertId();
        foreach ($d['category_ids'] as $cid) {
            if (isset($specMap[$cid])) {
                $db->prepare('INSERT IGNORE INTO doctor_specialty (doctor_id, specialty_id) VALUES (?,?)')->execute([$did, $specMap[$cid]]);
            }
        }
    }

    foreach ($data['testimonials'] as $t) {
        $db->prepare('INSERT INTO testimonials (wp_id, author, content, rating, published_at) VALUES (?,?,?,?,?)')
            ->execute([$t['wp_id'], $t['author'], $t['content'], $t['rating'], $date($t['published'])]);
    }

    foreach ($content['partners'] as $i => [$name, $logo]) {
        $db->prepare('INSERT INTO partners (name, logo, position) VALUES (?,?,?)')->execute([$name, '/uploads/' . $logo, $i]);
    }
    $db->commit();
} catch (Throwable $e) {
    $db->rollBack();
    fwrite(STDERR, 'Seed failed: ' . $e->getMessage() . PHP_EOL);
    exit(1);
}

// admin account
$user = Env::get('ADMIN_USER', 'admin');
$pass = Env::get('ADMIN_PASS');
$generated = false;
if (!$pass) {
    $pass = bin2hex(random_bytes(8));
    $generated = true;
}
Admin::create($user, $pass);

echo sprintf(
    "Seeded: %d pages, %d specialties, %d doctors, %d testimonials, %d partners.\nAdmin user: %s%s\n",
    count($data['pages']), count($data['specialties']), count($data['doctors']), count($data['testimonials']), count($content['partners']),
    $user, $generated ? "  password: {$pass}  (change it; shown once)" : ''
);
