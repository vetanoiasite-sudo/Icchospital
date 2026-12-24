<?php
declare(strict_types=1);

final class Subscriber extends Model
{
    protected static string $table = 'subscribers';
    protected static array $columns = ['email'];
    protected static string $orderBy = 'created_at DESC';
}
