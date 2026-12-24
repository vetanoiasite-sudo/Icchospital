<?php
declare(strict_types=1);

/** Public form endpoints: appointment booking, contact message, newsletter. */
final class FormController
{
    public function appointment(Request $r): array
    {
        $d = Validator::validate($r->all(), [
            'full_name' => 'required|max:190|min:2',
            'phone' => 'required|phone',
            'age' => 'int|min:0|max:120',
            'visit_date' => 'required|date',
            'visit_time' => 'max:5',
            'visit_type' => 'max:60',
            'message' => 'max:2000',
            'doctor_id' => 'int',
            'specialty_id' => 'int',
        ]);
        if ($d['visit_date'] < date('Y-m-d')) {
            throw new HttpException(422, 'Validation failed', ['visit_date' => 'past']);
        }
        if ($d['doctor_id'] && !Doctor::find((int) $d['doctor_id'])) {
            throw new HttpException(422, 'Validation failed', ['doctor_id' => 'unknown']);
        }
        if ($d['specialty_id'] && !Specialty::find((int) $d['specialty_id'])) {
            throw new HttpException(422, 'Validation failed', ['specialty_id' => 'unknown']);
        }
        $d['ip'] = $r->ip();
        $id = Appointment::create($d);
        Mailer::notify('طلب حجز جديد', "الاسم: {$d['full_name']}\nالهاتف: {$d['phone']}\nالتاريخ: {$d['visit_date']} {$d['visit_time']}\nالنوع: {$d['visit_type']}");
        return ['ok' => true, 'id' => $id];
    }

    public function contact(Request $r): array
    {
        $d = Validator::validate($r->all(), [
            'full_name' => 'required|max:190|min:2',
            'phone' => 'phone',
            'email' => 'email|max:190',
            'subject' => 'max:255',
            'message' => 'required|max:5000|min:3',
        ]);
        $d['ip'] = $r->ip();
        $id = ContactMessage::create($d);
        Mailer::notify('رسالة جديدة من الموقع: ' . ($d['subject'] ?? ''), "{$d['full_name']} ({$d['email']} {$d['phone']})\n\n{$d['message']}");
        return ['ok' => true, 'id' => $id];
    }

    public function subscribe(Request $r): array
    {
        $d = Validator::validate($r->all(), ['email' => 'required|email|max:190']);
        $st = Database::pdo()->prepare('INSERT IGNORE INTO subscribers (email) VALUES (?)');
        $st->execute([mb_strtolower($d['email'])]);
        return ['ok' => true];
    }
}
