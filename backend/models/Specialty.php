<?php
declare(strict_types=1);

final class Specialty extends Model
{
    protected static string $table = 'specialties';
    protected static array $columns = ['slug', 'name', 'position'];
    protected static string $orderBy = 'position ASC, name ASC';

    /** Specialties with the number of published doctors. */
    public static function withCounts(): array
    {
        $sql = "SELECT s.id, s.slug, s.name, COUNT(d.id) AS doctors_count
                FROM specialties s
                LEFT JOIN doctor_specialty ds ON ds.specialty_id = s.id
                LEFT JOIN doctors d ON d.id = ds.doctor_id AND d.status = 'publish'
                GROUP BY s.id ORDER BY s.position, s.name";
        return Database::pdo()->query($sql)->fetchAll();
    }

    private const ORDER_SETTING = 'specialty_doctor_order';

    /** Saved order of doctors inside each specialty: {specialtyId: [doctorId, ...]} (kept in settings, no schema change). */
    private static function savedOrder(): array
    {
        $raw = Setting::all()[self::ORDER_SETTING] ?? [];
        $out = [];
        foreach ((is_array($raw) ? $raw : []) as $sid => $ids) {
            $out[(int) $sid] = array_flip(array_map('intval', is_array($ids) ? $ids : []));
        }
        return $out;
    }

    /** Stable sort: ids with a saved position first (in that order), the rest keep their given order. */
    private static function sortIds(array $ids, array $pos): array
    {
        $idx = array_flip($ids);
        usort($ids, static function ($a, $b) use ($pos, $idx) {
            $pa = $pos[$a] ?? PHP_INT_MAX;
            $pb = $pos[$b] ?? PHP_INT_MAX;
            return $pa <=> $pb ?: $idx[$a] <=> $idx[$b];
        });
        return $ids;
    }

    /** Public: every specialty that has published doctors, with their cards (doctors ordered like the doctors list). */
    public static function withDoctors(): array
    {
        $db = Database::pdo();
        $specs = $db->query('SELECT id, slug, name FROM specialties ORDER BY position, name')->fetchAll();
        $rows = $db->query("SELECT ds.specialty_id, d.id, d.slug, d.name, d.specialty_summary, d.image, d.book_enabled
            FROM doctor_specialty ds JOIN doctors d ON d.id = ds.doctor_id AND d.status = 'publish'
            ORDER BY d.position, d.id")->fetchAll();
        $by = [];
        foreach ($rows as $r) {
            $sid = (int) $r['specialty_id'];
            unset($r['specialty_id']);
            $by[$sid][] = $r;
        }
        $order = self::savedOrder();
        $out = [];
        foreach ($specs as $s) {
            $sid = (int) $s['id'];
            if (empty($by[$sid])) {
                continue;
            }
            $docs = array_column($by[$sid], null, 'id');
            $s['doctors'] = array_map(static fn ($id) => $docs[$id], self::sortIds(array_map('intval', array_keys($docs)), $order[$sid] ?? []));
            $out[] = $s;
        }
        return $out;
    }

    /** Admin: {specialtyId: [doctorId, ...]} straight from doctor_specialty. */
    public static function selection(): array
    {
        $out = [];
        foreach (Database::pdo()->query('SELECT specialty_id, doctor_id FROM doctor_specialty ORDER BY doctor_id')->fetchAll() as $r) {
            $out[(int) $r['specialty_id']][] = (int) $r['doctor_id'];
        }
        $order = self::savedOrder();
        foreach ($out as $sid => $ids) {
            $out[$sid] = self::sortIds($ids, $order[$sid] ?? []);
        }
        return $out;
    }

    /** Admin: replace the doctors of every specialty present in $map ({specialtyId: [doctorId...]}). */
    public static function saveDoctors(array $map): void
    {
        $db = Database::pdo();
        $specIds = array_map('intval', $db->query('SELECT id FROM specialties')->fetchAll(PDO::FETCH_COLUMN));
        $docIds = array_flip(array_map('intval', $db->query('SELECT id FROM doctors')->fetchAll(PDO::FETCH_COLUMN)));
        $del = $db->prepare('DELETE FROM doctor_specialty WHERE specialty_id = ?');
        $ins = $db->prepare('INSERT IGNORE INTO doctor_specialty (doctor_id, specialty_id) VALUES (?, ?)');
        $saved = Setting::all()[self::ORDER_SETTING] ?? [];
        $saved = is_array($saved) ? $saved : [];
        $db->beginTransaction();
        try {
            foreach ($map as $sid => $ids) {
                $sid = (int) $sid;
                if (!in_array($sid, $specIds, true)) {
                    continue;
                }
                $del->execute([$sid]);
                $kept = [];
                foreach (array_unique(array_map('intval', is_array($ids) ? $ids : [])) as $did) {
                    if (isset($docIds[$did])) {
                        $ins->execute([$did, $sid]);
                        $kept[] = $did;
                    }
                }
                if ($kept) {
                    $saved[(string) $sid] = $kept;
                } else {
                    unset($saved[(string) $sid]);
                }
            }
            $db->commit();
            Setting::set(self::ORDER_SETTING, (object) $saved);
        } catch (Throwable $e) {
            $db->rollBack();
            throw $e;
        }
    }
}
