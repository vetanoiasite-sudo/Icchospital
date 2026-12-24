<?php
declare(strict_types=1);

/**
 * Tiny validator. Rules: required|string|email|phone|int|date|in:a,b|max:N|min:N  (nullable skips empty values)
 */
final class Validator
{
    public static function validate(array $data, array $rules): array
    {
        $errors = [];
        $clean = [];
        foreach ($rules as $field => $ruleStr) {
            $rs = explode('|', $ruleStr);
            $value = $data[$field] ?? null;
            if (is_string($value)) {
                $value = trim($value);
            }
            $empty = $value === null || $value === '';
            if ($empty) {
                if (in_array('required', $rs, true)) {
                    $errors[$field] = 'required';
                }
                $clean[$field] = null;
                continue;
            }
            foreach ($rs as $r) {
                [$name, $arg] = array_pad(explode(':', $r, 2), 2, null);
                $bad = match ($name) {
                    'email' => !filter_var($value, FILTER_VALIDATE_EMAIL),
                    'phone' => !preg_match('/^[0-9+()\-\s٠-٩]{6,25}$/u', (string) $value),
                    'int' => filter_var($value, FILTER_VALIDATE_INT) === false,
                    'date' => !preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $value) || !checkdate((int) substr((string) $value, 5, 2), (int) substr((string) $value, 8, 2), (int) substr((string) $value, 0, 4)),
                    'in' => !in_array((string) $value, explode(',', (string) $arg), true),
                    'max' => is_numeric($value) ? $value > (int) $arg : mb_strlen((string) $value) > (int) $arg,
                    'min' => is_numeric($value) ? $value < (int) $arg : mb_strlen((string) $value) < (int) $arg,
                    default => false,
                };
                if ($bad) {
                    $errors[$field] = $name;
                    break;
                }
            }
            $clean[$field] = $value;
        }
        if ($errors) {
            throw new HttpException(422, 'Validation failed', $errors);
        }
        return $clean;
    }
}
