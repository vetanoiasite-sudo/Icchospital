<?php
declare(strict_types=1);

final class DoctorController
{
    public function index(Request $r): array
    {
        $page = max(1, (int) ($r->query['page'] ?? 1));
        $per = min(100, max(1, (int) ($r->query['per_page'] ?? 100)));
        return Doctor::listing($r->query['q'] ?? null, $r->query['specialty'] ?? null, $page, $per);
    }

    public function show(Request $r): array
    {
        $doc = Doctor::bySlug($r->params['slug']);
        if (!$doc || $doc['status'] !== 'publish') {
            throw new HttpException(404, 'Doctor not found');
        }
        return $doc;
    }

    public function specialties(Request $r): array
    {
        return ['items' => Specialty::withCounts()];
    }
}
