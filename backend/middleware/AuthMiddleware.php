<?php
declare(strict_types=1);

/** Requires a valid admin bearer token. */
final class AuthMiddleware
{
    public function handle(Request $req): void
    {
        $token = $req->bearerToken();
        $admin = $token ? Admin::fromToken($token) : null;
        if (!$admin) {
            throw new HttpException(401, 'Unauthorized');
        }
        $req->admin = $admin;
    }
}
