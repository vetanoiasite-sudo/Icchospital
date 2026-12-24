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
}
