<?php
declare(strict_types=1);

final class Partner extends Model
{
    protected static string $table = 'partners';
    protected static array $columns = ['name', 'logo', 'position'];
    protected static string $orderBy = 'position ASC, id ASC';
}
