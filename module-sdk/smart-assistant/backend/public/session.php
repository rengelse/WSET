<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
if (($_SERVER['REQUEST_METHOD']??'')!=='GET') {header('Allow: GET');http_response_code(405);exit;}
ini_set('session.use_strict_mode','1');
session_set_cookie_params(['path'=>'/','httponly'=>true,'secure'=>!empty($_SERVER['HTTPS'])&&$_SERVER['HTTPS']!=='off','samesite'=>'Lax']);
session_start();
if (!isset($_SESSION['csrf']))$_SESSION['csrf']=bin2hex(random_bytes(24));
echo json_encode(['csrf'=>$_SESSION['csrf']],JSON_THROW_ON_ERROR);
