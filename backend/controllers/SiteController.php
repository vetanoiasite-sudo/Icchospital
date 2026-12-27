<?php
declare(strict_types=1);

/** Site-wide data: settings, menus, page index, sitemap. */
final class SiteController
{
    public function bootstrap(Request $r): array
    {
        return [
            'settings' => Setting::all(),
            'menus' => Menu::all(),
            'pages' => Page::index(),
            'specialties' => Specialty::withCounts(),
        ];
    }

    public function page(Request $r): array
    {
        $page = Page::byKeyOrSlug($r->params['key']);
        if (!$page) {
            throw new HttpException(404, 'Page not found');
        }
        if ($page['template'] === 'home') {
            $page['featured_doctors'] = Doctor::featured(20);
            $page['testimonials'] = Testimonial::all("status = 'publish'", [], null, 12);
            $page['partners'] = Partner::all();
        }
        if ($page['template'] === 'doctors') {
            $page['specialty_doctors'] = Specialty::withDoctors();
        }
        return $page;
    }

    public function testimonials(Request $r): array
    {
        return ['items' => Testimonial::all("status = 'publish'")];
    }

    public function partners(Request $r): array
    {
        return ['items' => Partner::all()];
    }

    public function sitemap(Request $r): never
    {
        $base = rtrim(Env::get('SITE_URL', ''), '/');
        $urls = [['/', null]];
        foreach (Page::index() as $p) {
            if ($p['template'] !== 'home') {
                $urls[] = ['/' . rawurlencode($p['slug']), null];
            }
        }
        foreach (Doctor::all("status = 'publish'") as $d) {
            $urls[] = ['/' . rawurlencode($d['slug']), $d['updated_at'] ?? null];
        }
        header('Content-Type: application/xml; charset=utf-8');
        echo '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
        foreach ($urls as [$loc, $mod]) {
            echo '<url><loc>' . htmlspecialchars($base . $loc, ENT_XML1) . '</loc>';
            if ($mod) {
                echo '<lastmod>' . date('c', strtotime($mod)) . '</lastmod>';
            }
            echo '</url>';
        }
        echo '</urlset>';
        exit;
    }
}
