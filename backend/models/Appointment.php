<?php
declare(strict_types=1);

final class Appointment extends Model
{
    protected static string $table = 'appointments';
    protected static array $columns = ['doctor_id', 'specialty_id', 'full_name', 'phone', 'age', 'visit_date', 'visit_time', 'visit_type', 'message', 'status', 'ip'];
    protected static string $orderBy = 'created_at DESC, id DESC';
}
