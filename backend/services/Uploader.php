<?php
declare(strict_types=1);

final class Uploader
{
    private const ALLOWED = [
        'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif', 'image/svg+xml' => 'svg',
    ];

    /** Stores an uploaded image under backend/uploads/YYYY/MM and returns its public path. */
    public static function image(array $file): string
    {
        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            throw new HttpException(422, 'Upload failed');
        }
        if ($file['size'] > 8 * 1024 * 1024) {
            throw new HttpException(422, 'File too large (max 8MB)');
        }
        $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
        if (!isset(self::ALLOWED[$mime])) {
            throw new HttpException(422, 'Unsupported file type');
        }
        $rel = date('Y/m');
        $dir = BACKEND_PATH . '/uploads/' . $rel;
        if (!is_dir($dir) && !mkdir($dir, 0775, true)) {
            throw new HttpException(500, 'Cannot create upload directory');
        }
        $name = bin2hex(random_bytes(8)) . '.' . self::ALLOWED[$mime];
        if (!move_uploaded_file($file['tmp_name'], "{$dir}/{$name}")) {
            throw new HttpException(500, 'Cannot save file');
        }
        return "/uploads/{$rel}/{$name}";
    }
}
