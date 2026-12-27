<?php
declare(strict_types=1);

/** @var Router $router */

$site = new SiteController();
$doctors = new DoctorController();
$forms = new FormController();
$auth = new AuthController();
$admin = new AdminController();
$seo = new SeoController();

// ---- public ----
$router->get('/bootstrap', [$site, 'bootstrap']);
$router->get('/pages/{key}', [$site, 'page']);
$router->get('/doctors', [$doctors, 'index']);
$router->get('/doctors/{slug}', [$doctors, 'show']);
$router->get('/specialties', [$doctors, 'specialties']);
$router->get('/testimonials', [$site, 'testimonials']);
$router->get('/partners', [$site, 'partners']);
$router->get('/sitemap.xml', [$site, 'sitemap']);
$router->get('/public/seo', [$seo, 'publicSeo']);

$router->post('/appointments', [$forms, 'appointment'], [RateLimitMiddleware::class]);
$router->post('/contact', [$forms, 'contact'], [RateLimitMiddleware::class]);
$router->post('/subscribe', [$forms, 'subscribe'], [RateLimitMiddleware::class]);

// ---- auth ----
$router->post('/auth/login', [$auth, 'login'], [RateLimitMiddleware::class]);
$router->get('/auth/me', [$auth, 'me'], [AuthMiddleware::class]);
$router->post('/auth/logout', [$auth, 'logout'], [AuthMiddleware::class]);

// ---- admin (token protected) ----
$A = [AuthMiddleware::class];
$router->get('/admin/settings', [$admin, 'settings'], $A);
$router->put('/admin/settings', [$admin, 'saveSettings'], $A);
// SEO module (must stay above the generic /admin/{resource} routes)
$router->get('/admin/seo', [$seo, 'adminGet'], $A);
$router->put('/admin/seo', [$seo, 'adminSave'], $A);
$router->get('/admin/seo/audit', [$seo, 'auditSite'], $A);
$router->post('/admin/seo/audit', [$seo, 'audit'], $A);
$router->get('/admin/seo/publish', [$seo, 'publishStatus'], $A);
$router->put('/admin/pages/{key}/sections/{section}', [$admin, 'section'], $A);
$router->post('/admin/upload', [$admin, 'upload'], $A);
$router->get('/admin/home-doctors', [$admin, 'homeDoctors'], $A);
$router->put('/admin/home-doctors', [$admin, 'saveHomeDoctors'], $A);
$router->get('/admin/specialty-doctors', [$admin, 'specialtyDoctors'], $A);
$router->put('/admin/specialty-doctors', [$admin, 'saveSpecialtyDoctors'], $A);
$router->get('/admin/stats', [$admin, 'stats'], $A);
$router->get('/admin/media', [$admin, 'media'], $A);
$router->delete('/admin/media', [$admin, 'mediaDelete'], $A);
$router->get('/admin/menus', [$admin, 'menus'], $A);
$router->put('/admin/menus/{slug}', [$admin, 'saveMenu'], $A);
$router->get('/admin/pages/{key}/sections', [$admin, 'pageSections'], $A);
$router->get('/admin/{resource}', [$admin, 'index'], $A);
$router->post('/admin/{resource}', [$admin, 'store'], $A);
$router->get('/admin/{resource}/{id}', [$admin, 'show'], $A);
$router->put('/admin/{resource}/{id}', [$admin, 'update'], $A);
$router->delete('/admin/{resource}/{id}', [$admin, 'destroy'], $A);
