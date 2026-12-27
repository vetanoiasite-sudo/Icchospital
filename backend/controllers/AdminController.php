<?php
declare(strict_types=1);

/**
 * Authenticated CRUD for all content resources + settings, page editing and uploads.
 */
final class AdminController
{
    /** resource => model class */
    private const RESOURCES = [
        'doctors' => Doctor::class,
        'specialties' => Specialty::class,
        'testimonials' => Testimonial::class,
        'partners' => Partner::class,
        'appointments' => Appointment::class,
        'messages' => ContactMessage::class,
        'subscribers' => Subscriber::class,
        'pages' => Page::class,
    ];

    private function model(Request $r): string
    {
        $m = self::RESOURCES[$r->params['resource']] ?? null;
        if (!$m) {
            throw new HttpException(404, 'Unknown resource');
        }
        return $m;
    }

    public function index(Request $r): array
    {
        $m = $this->model($r);
        $page = max(1, (int) ($r->query['page'] ?? 1));
        $per = min(200, max(1, (int) ($r->query['per_page'] ?? 50)));
        return [
            'items' => $m::all('1', [], null, $per, ($page - 1) * $per),
            'total' => $m::count(),
            'page' => $page,
            'per_page' => $per,
        ];
    }

    public function show(Request $r): array
    {
        $m = $this->model($r);
        $row = $m::find((int) $r->params['id']);
        if (!$row) {
            throw new HttpException(404, 'Not found');
        }
        if ($m === Doctor::class) {
            $rows = [$row];
            Doctor::attachSpecialties($rows);
            $row = $rows[0];
        }
        return $row;
    }

    public function store(Request $r): array
    {
        $m = $this->model($r);
        if ($m === Appointment::class || $m === ContactMessage::class) {
            throw new HttpException(405, 'Read-only resource');
        }
        $data = $this->clean($m, $r->all());
        $id = $m::create($data);
        if ($m === Doctor::class) {
            Doctor::syncSpecialties($id, (array) $r->input('specialty_ids', []));
        }
        return $this->show($this->withParams($r, $id));
    }

    public function update(Request $r): array
    {
        $m = $this->model($r);
        $id = (int) $r->params['id'];
        if (!$m::find($id)) {
            throw new HttpException(404, 'Not found');
        }
        $m::update($id, $this->clean($m, $r->all()));
        if ($m === Doctor::class && $r->input('specialty_ids') !== null) {
            Doctor::syncSpecialties($id, (array) $r->input('specialty_ids'));
        }
        return $this->show($r);
    }

    public function destroy(Request $r): array
    {
        $m = $this->model($r);
        $m::delete((int) $r->params['id']);
        return ['ok' => true];
    }


    public function stats(Request $r): array
    {
        $db = Database::pdo();
        $one = fn (string $sql) => (int) $db->query($sql)->fetchColumn();
        return [
            'counts' => [
                'doctors' => $one("SELECT COUNT(*) FROM doctors"),
                'doctors_no_photo' => $one("SELECT COUNT(*) FROM doctors WHERE image IS NULL OR image = ''"),
                'appointments_new' => $one("SELECT COUNT(*) FROM appointments WHERE status = 'new'"),
                'appointments' => $one("SELECT COUNT(*) FROM appointments"),
                'messages_unread' => $one("SELECT COUNT(*) FROM contact_messages WHERE is_read = 0"),
                'subscribers' => $one("SELECT COUNT(*) FROM subscribers"),
                'testimonials' => $one("SELECT COUNT(*) FROM testimonials"),
                'partners' => $one("SELECT COUNT(*) FROM partners"),
            ],
            'recent_appointments' => Appointment::all('1', [], null, 6),
            'recent_messages' => ContactMessage::all('1', [], null, 6),
        ];
    }

    /** All uploaded images, newest first. */
    public function media(Request $r): array
    {
        $root = realpath(BACKEND_PATH . '/uploads');
        $items = [];
        if ($root) {
            $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS));
            foreach ($it as $f) {
                if (!$f->isFile() || !preg_match('/\.(jpe?g|png|webp|gif|svg)$/i', $f->getFilename())) {
                    continue;
                }
                $rel = str_replace('\\', '/', substr($f->getPathname(), strlen($root)));
                $items[] = ['path' => '/uploads' . $rel, 'name' => $f->getFilename(), 'size' => $f->getSize(), 'time' => $f->getMTime()];
            }
        }
        usort($items, fn ($a, $b) => $b['time'] <=> $a['time']);
        return ['items' => $items, 'total' => count($items)];
    }

    public function mediaDelete(Request $r): array
    {
        $path = (string) ($r->query['path'] ?? '');
        $root = realpath(BACKEND_PATH . '/uploads');
        $full = realpath(BACKEND_PATH . $path);
        if (!$root || !$full || !str_starts_with($path, '/uploads/') || !str_starts_with($full, $root) || !is_file($full)) {
            throw new HttpException(404, 'File not found');
        }
        unlink($full);
        return ['ok' => true];
    }

    /** Home page team: ordered selection + every other doctor (for the picker). */
    public function homeDoctors(Request $r): array
    {
        $rows = Database::pdo()->query("SELECT id, slug, name, specialty_summary, image, avatar_image, featured, featured_order, status
            FROM doctors ORDER BY (featured = 0), (featured_order = 0), featured_order, position, id")->fetchAll();
        return ['limit' => 20, 'items' => $rows];
    }

    public function saveHomeDoctors(Request $r): array
    {
        $ids = $r->input('ids', []);
        if (!is_array($ids) || count($ids) > 60) {
            throw new HttpException(422, 'ids must be a list');
        }
        Doctor::saveHomeSelection($ids);
        return $this->homeDoctors($r);
    }

    /** Specialties, every doctor, and which doctors belong to each specialty. */
    public function specialtyDoctors(Request $r): array
    {
        $db = Database::pdo();
        return [
            'specialties' => $db->query('SELECT id, slug, name FROM specialties ORDER BY position, name')->fetchAll(),
            'doctors' => $db->query('SELECT id, slug, name, specialty_summary, image, avatar_image, status FROM doctors ORDER BY position, id')->fetchAll(),
            'selection' => (object) Specialty::selection(),
        ];
    }

    public function saveSpecialtyDoctors(Request $r): array
    {
        $sel = $r->input('selection', []);
        if (!is_array($sel)) {
            throw new HttpException(422, 'selection must be an object');
        }
        Specialty::saveDoctors($sel);
        return $this->specialtyDoctors($r);
    }

    public function menus(Request $r): array
    {
        return Menu::all();
    }

    public function saveMenu(Request $r): array
    {
        $db = Database::pdo();
        $st = $db->prepare('SELECT id FROM menus WHERE slug = ?');
        $st->execute([$r->params['slug']]);
        $id = (int) $st->fetchColumn();
        if (!$id) {
            throw new HttpException(404, 'Menu not found');
        }
        $db->beginTransaction();
        $db->prepare('DELETE FROM menu_items WHERE menu_id = ?')->execute([$id]);
        $ins = $db->prepare('INSERT INTO menu_items (menu_id, parent_id, label, url, position) VALUES (?, NULL, ?, ?, ?)');
        foreach ((array) $r->input('items', []) as $i => $it) {
            $label = trim((string) ($it['label'] ?? ''));
            $url = trim((string) ($it['url'] ?? ''));
            if ($label !== '' && $url !== '') {
                $ins->execute([$id, $label, $url, $i]);
            }
        }
        $db->commit();
        return Menu::all();
    }

    /** Page with all its sections, regardless of publish status. */
    public function pageSections(Request $r): array
    {
        $st = Database::pdo()->prepare('SELECT id FROM pages WHERE id = ? OR page_key = ?');
        $st->execute([$r->params['key'], $r->params['key']]);
        $id = (int) $st->fetchColumn();
        $page = $id ? Page::find($id) : null;
        if (!$page) {
            throw new HttpException(404, 'Page not found');
        }
        $st = Database::pdo()->prepare('SELECT section_key, data FROM page_sections WHERE page_id = ? ORDER BY position');
        $st->execute([$id]);
        $sections = [];
        foreach ($st->fetchAll() as $s) {
            $sections[$s['section_key']] = json_decode($s['data'], true);
        }
        $page['sections'] = $sections;
        return $page;
    }

    public function settings(Request $r): array
    {
        $all = Setting::all();
        unset($all['specialty_doctor_order']); // managed from "أطباء التخصصات"
        return $all;
    }

    public function saveSettings(Request $r): array
    {
        foreach ($r->all() as $k => $v) {
            if (is_string($k) && $k !== 'specialty_doctor_order' && preg_match('/^[a-z0-9_]{1,100}$/', $k)) {
                Setting::set($k, $v);
            }
        }
        return $this->settings($r);
    }

    public function section(Request $r): array
    {
        $page = Page::byKeyOrSlug($r->params['key']);
        if (!$page) {
            throw new HttpException(404, 'Page not found');
        }
        $data = $r->all();
        if (!is_array($data)) {
            throw new HttpException(422, 'Invalid section');
        }
        Page::saveSection((int) $page['id'], $r->params['section'], $data);
        return ['ok' => true];
    }

    public function upload(Request $r): array
    {
        if (empty($_FILES['file'])) {
            throw new HttpException(422, 'No file');
        }
        return ['path' => Uploader::image($_FILES['file'])];
    }

    private function clean(string $model, array $data): array
    {
        if ($model === Doctor::class || $model === Page::class || $model === Specialty::class) {
            if (isset($data['slug'])) {
                $data['slug'] = trim(preg_replace('/\s+/u', '-', (string) $data['slug']), '/-');
            }
        }
        return $data;
    }

    private function withParams(Request $r, int $id): Request
    {
        $r->params['id'] = (string) $id;
        return $r;
    }
}
