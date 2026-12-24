<?php
declare(strict_types=1);

final class AuthController
{
    public function login(Request $r): array
    {
        $d = Validator::validate($r->all(), ['username' => 'required|max:100', 'password' => 'required|max:200']);
        $token = Admin::login($d['username'], $d['password']);
        if (!$token) {
            throw new HttpException(401, 'Invalid credentials');
        }
        return ['token' => $token];
    }

    public function me(Request $r): array
    {
        return ['admin' => $r->admin];
    }

    public function logout(Request $r): array
    {
        if ($t = $r->bearerToken()) {
            Admin::logout($t);
        }
        return ['ok' => true];
    }
}
