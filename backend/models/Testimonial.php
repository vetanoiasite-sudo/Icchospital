<?php
declare(strict_types=1);

final class Testimonial extends Model
{
    protected static string $table = 'testimonials';
    protected static array $columns = ['author', 'content', 'rating', 'status', 'published_at'];
    protected static string $orderBy = 'published_at DESC, id DESC';
}
