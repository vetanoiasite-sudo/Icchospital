<?php
declare(strict_types=1);

/**
 * Backend of the SEO module (PHP port of seo-module/backend/node/seo-routes.mjs).
 *   GET  /api/public/seo          saved SEO (public: the head component and the build step read it)
 *   GET  /api/admin/seo           saved SEO (admin)
 *   PUT  /api/admin/seo           save it (admin)
 *   GET  /api/admin/seo/audit     { site }: the address the audit opens
 *   POST /api/admin/seo/audit     { urls } -> how the live site answers each (redirects reported, not followed)
 *   GET  /api/admin/seo/publish   { configured:false }: no one-click publish here, the site is rebuilt by hand
 * The saved SEO is one JSON document in the `settings` table (key "seo_module").
 */
final class SeoController
{
    private const KEY = 'seo_module';
    private const MAX_URLS = 80;
    private const MAX_BODY = 2097152;   // bytes of a page kept for the audit
    private const MAX_SAVE = 524288;
    private const UA = 'Mozilla/5.0 (compatible; SEO-Module-Audit/1.0)';

    /** The saved document as raw JSON text (or null) and when it last changed. */
    private function stored(): array
    {
        $st = Database::pdo()->prepare('SELECT `value`, updated_at FROM settings WHERE `key` = ?');
        $st->execute([self::KEY]);
        $row = $st->fetch();
        return $row ? [$row['value'], $row['updated_at']] : [null, null];
    }

    private function sendRaw(?string $json, int $cacheSeconds = 0): never
    {
        http_response_code(200);
        header('Content-Type: application/json; charset=utf-8');
        header($cacheSeconds ? "Cache-Control: public, max-age=$cacheSeconds" : 'Cache-Control: no-store');
        echo $json ?? 'null';
        exit;
    }

    public function publicSeo(Request $r): never
    {
        $this->sendRaw($this->stored()[0], 60);
    }

    public function adminGet(Request $r): never
    {
        $this->sendRaw($this->stored()[0]);
    }

    public function adminSave(Request $r): array
    {
        $body = $r->all();
        if ($body !== [] && array_is_list($body)) {
            throw new HttpException(400, 'Send the SEO settings as one JSON object.');
        }
        $value = $body === [] ? new stdClass() : $body;
        $encoded = json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($encoded === false || strlen($encoded) > self::MAX_SAVE) {
            throw new HttpException(413, 'The SEO settings are too large.');
        }
        Setting::set(self::KEY, $value);
        http_response_code(204);
        exit;
    }

    public function publishStatus(Request $r): array
    {
        [, $at] = $this->stored();
        return ['configured' => false, 'lastRun' => null, 'contentUpdatedAt' => $at ? date('c', strtotime($at)) : null];
    }

    // ---------- audit ----------

    /** The address the audit opens: SEO_AUDIT_URL, else SITE_URL. */
    private function site(): array
    {
        $url = rtrim((string) (Env::get('SEO_AUDIT_URL') ?: Env::get('SITE_URL', '')), '/');
        $p = parse_url($url);
        if (!$p || empty($p['host']) || !in_array($p['scheme'] ?? '', ['http', 'https'], true)) {
            throw new HttpException(500, 'Set SITE_URL (or SEO_AUDIT_URL) in backend/.env to the public address of the site.');
        }
        return [$url, $p];
    }

    public function auditSite(Request $r): array
    {
        return ['site' => $this->site()[0]];
    }

    /** A path on the site, or a full http(s) address on the site's domain (or its www form); anything else is refused. */
    private function target(mixed $raw, string $site, array $sp): ?string
    {
        if (!is_string($raw) || $raw === '' || strlen($raw) > 2000) {
            return null;
        }
        if ($raw[0] === '/' && !str_starts_with($raw, '//')) {
            return $site . $raw;
        }
        $u = parse_url($raw);
        if (!$u || !in_array($u['scheme'] ?? '', ['http', 'https'], true) || empty($u['host'])) {
            return null;
        }
        if ((string) ($u['port'] ?? '') !== (string) ($sp['port'] ?? '')) {
            return null;
        }
        $bare = preg_replace('/^www\./i', '', strtolower($sp['host']));
        $host = strtolower($u['host']);
        return ($host === $bare || $host === "www.$bare") ? $raw : null;
    }

    private static function absolute(string $loc, string $base): string
    {
        if (preg_match('#^https?://#i', $loc)) {
            return $loc;
        }
        $b = parse_url($base);
        $origin = $b['scheme'] . '://' . $b['host'] . (isset($b['port']) ? ':' . $b['port'] : '');
        if (str_starts_with($loc, '//')) {
            return $b['scheme'] . ':' . $loc;
        }
        if (str_starts_with($loc, '/')) {
            return $origin . $loc;
        }
        return $origin . rtrim(dirname($b['path'] ?? '/'), '/') . '/' . $loc;
    }

    public function audit(Request $r): array
    {
        if (!function_exists('curl_init')) {
            throw new HttpException(500, 'The PHP curl extension is required for the audit.');
        }
        [$site, $sp] = $this->site();
        $urls = $r->input('urls');
        if (!is_array($urls) || !$urls || count($urls) > self::MAX_URLS) {
            throw new HttpException(400, 'Send 1–' . self::MAX_URLS . ' addresses.');
        }
        $urls = array_values($urls);
        $out = [];
        // 8 at a time
        foreach (array_chunk(array_keys($urls), 8) as $chunk) {
            $multi = curl_multi_init();
            $jobs = [];
            foreach ($chunk as $i) {
                $t = $this->target($urls[$i], $site, $sp);
                if ($t === null) {
                    $out[$i] = $this->blank((string) (is_string($urls[$i]) ? $urls[$i] : ''), 0, 'Not an address on this site');
                    continue;
                }
                $state = (object) ['headers' => [], 'body' => '', 'size' => 0];
                $ch = curl_init($t);
                curl_setopt_array($ch, [
                    CURLOPT_FOLLOWLOCATION => false,
                    CURLOPT_TIMEOUT => 15,
                    CURLOPT_CONNECTTIMEOUT => 8,
                    CURLOPT_USERAGENT => self::UA,
                    CURLOPT_ENCODING => 'gzip, deflate',   // the Content-Encoding header is kept; the body is decoded
                    CURLOPT_HTTPHEADER => ['Cache-Control: no-cache'],
                    CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
                    CURLOPT_HEADERFUNCTION => static function ($c, string $line) use ($state): int {
                        $p = strpos($line, ':');
                        if ($p !== false) {
                            $state->headers[strtolower(trim(substr($line, 0, $p)))] = trim(substr($line, $p + 1));
                        } elseif (str_starts_with($line, 'HTTP/')) {
                            $state->headers = [];
                        }
                        return strlen($line);
                    },
                    CURLOPT_WRITEFUNCTION => static function ($c, string $data) use ($state): int {
                        $state->size += strlen($data);
                        if (strlen($state->body) < self::MAX_BODY) {
                            $state->body .= substr($data, 0, self::MAX_BODY - strlen($state->body));
                        }
                        return strlen($data);
                    },
                ]);
                curl_multi_add_handle($multi, $ch);
                $jobs[$i] = [$ch, $state, $t];
            }
            do {
                $status = curl_multi_exec($multi, $running);
                if ($running) {
                    curl_multi_select($multi, 1.0);
                }
            } while ($running && $status === CURLM_OK);

            foreach ($jobs as $i => [$ch, $state, $t]) {
                $err = curl_error($ch);
                $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
                $ms = (int) round(curl_getinfo($ch, CURLINFO_TOTAL_TIME) * 1000);
                $h = $state->headers;
                $type = isset($h['content-type']) ? trim(explode(';', $h['content-type'])[0]) : null;
                $isText = $type && (str_starts_with($type, 'text/') || str_contains($type, 'xml') || str_contains($type, 'json'));
                $body = ($isText && $code > 0 && $code < 300) ? $state->body : null;
                if ($err !== '' || $code === 0) {
                    $out[$i] = $this->blank((string) $urls[$i], $ms, str_contains($err, 'timed out') ? 'Took longer than 15 seconds' : ($err ?: 'No answer'));
                } else {
                    $out[$i] = [
                        'url' => $urls[$i],
                        'status' => $code,
                        'ms' => $ms,
                        'location' => isset($h['location']) ? self::absolute($h['location'], $t) : null,
                        'contentType' => $type,
                        'length' => $body !== null ? strlen($body) : (int) ($h['content-length'] ?? 0),
                        'contentEncoding' => $h['content-encoding'] ?? null,
                        'xRobotsTag' => $h['x-robots-tag'] ?? null,
                        'hsts' => $h['strict-transport-security'] ?? null,
                        'body' => $body,
                        'error' => null,
                    ];
                }
                curl_multi_remove_handle($multi, $ch);
                curl_close($ch);
            }
            curl_multi_close($multi);
        }
        ksort($out);
        return array_values($out);
    }

    private function blank(string $url, int $ms, string $error): array
    {
        return ['url' => $url, 'status' => 0, 'ms' => $ms, 'location' => null, 'contentType' => null, 'length' => null,
            'contentEncoding' => null, 'xRobotsTag' => null, 'hsts' => null, 'body' => null, 'error' => $error];
    }
}
