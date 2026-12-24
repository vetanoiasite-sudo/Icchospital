<?php
declare(strict_types=1);

final class ContactMessage extends Model
{
    protected static string $table = 'contact_messages';
    protected static array $columns = ['full_name', 'phone', 'email', 'subject', 'message', 'is_read', 'ip'];
    protected static string $orderBy = 'created_at DESC, id DESC';
}
