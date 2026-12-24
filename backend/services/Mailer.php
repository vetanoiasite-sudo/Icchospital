<?php
declare(strict_types=1);

/**
 * Sends notification mail to the center when MAIL_TO is configured (uses PHP mail()).
 * Failures never break the request – submissions are always stored in MySQL first.
 */
final class Mailer
{
    public static function notify(string $subject, string $body): void
    {
        $to = Env::get('MAIL_TO');
        if (!$to) {
            return;
        }
        $from = Env::get('MAIL_FROM', 'no-reply@localhost');
        $headers = "From: {$from}\r\nContent-Type: text/plain; charset=UTF-8";
        @mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, $headers);
    }
}
