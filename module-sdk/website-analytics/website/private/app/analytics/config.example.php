<?php
// Copy to account-root/storage/analytics/config.php on the server ONLY.
// Never bundle actual database credentials or tokens into a publish archive.
return [
 'siteId'=>'replace-with-stable-project-id',
 'origin'=>'https://example.invalid',
 'enabled'=>false,
 'conversionEnabled'=>false, // Enable only with reviewed consent-aware hooks.
 'assistantEnabled'=>false, // Enable only with trusted consent-aware assistant adapter.
 'realEstateEnabled'=>false, // Enable only after trusted catalogue integration.
 'readKeyHash'=>'REPLACE_WITH_SHA256_OF_64_HEX_CHARACTER_RANDOM_KEY',
 'backend'=>'sqlite', // Default: PDO SQLite, no database account needed.
 // For MySQL, use backend=mysql and uncomment all three settings below.
 // 'dsn'=>'mysql:host=localhost;dbname=analytics;charset=utf8mb4',
 // 'dbUser'=>'analytics', 'dbPassword'=>'REPLACE',
 'eventsPerMinute'=>600,
 'retentionDays'=>365,
 // Stable logical page IDs, emitted by the trusted renderer (not URLs).
 'pages'=>['home','contact'],
];
