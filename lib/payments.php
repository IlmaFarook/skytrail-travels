<?php
// Card payments. The customer pays on a gateway's own page, so card numbers never reach
// this site. Two gateways sit behind the same functions: a built-in test gateway that
// needs no keys, and the PayHere sandbox when its keys are in .env.

// Added to a bookings query (table alias b) so each row says whether it has been paid.
const PAID_SQL = "(SELECT COUNT(*) FROM payments pa WHERE pa.booking_id = b.id AND pa.status = 'Paid') > 0 AS paid";

// ---- which gateway is switched on ----------------------------------------

function payhere_settings(): ?array
{
    $id = getenv('PAYHERE_MERCHANT_ID');
    $secret = getenv('PAYHERE_MERCHANT_SECRET');
    if (!$id || !$secret) {
        return null;
    }
    $live = getenv('PAYHERE_LIVE') === '1'; // anything else uses the sandbox, which never charges real money
    return [
        'merchant_id' => $id,
        'secret' => $secret,
        'checkout_url' => $live ? 'https://www.payhere.lk/pay/checkout' : 'https://sandbox.payhere.lk/pay/checkout',
    ];
}

function payment_provider(): string
{
    return getenv('PAYMENT_PROVIDER') === 'payhere' && payhere_settings() ? 'payhere' : 'test';
}

// The page's security policy only lets forms post to this site, plus the gateway when one is connected.
function payment_form_targets(): string
{
    $settings = payment_provider() === 'payhere' ? payhere_settings() : null;
    if (!$settings) {
        return "'self'";
    }
    $url = parse_url($settings['checkout_url']);
    return "'self' " . $url['scheme'] . '://' . $url['host'];
}

// The test gateway signs its messages with this secret. .env can set it; otherwise one is
// made once and kept in the database.
function test_gateway_secret(PDO $db): string
{
    $fromEnv = getenv('PAYMENT_TEST_SECRET');
    if ($fromEnv) {
        return $fromEnv;
    }
    $get = $db->prepare("SELECT value FROM settings WHERE key = 'payment_test_secret'");
    $get->execute();
    $secret = $get->fetchColumn();
    if (!$secret) {
        $db->prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('payment_test_secret', ?)")->execute([bin2hex(random_bytes(24))]);
        $get->execute();
        $secret = $get->fetchColumn();
    }
    return $secret;
}

// ---- amounts and references -----------------------------------------------

// What a booking costs, worked out here from the package price. The browser never sends an amount.
function booking_amount(array $booking): int
{
    return (int) $booking['price'] * (int) $booking['travellers'];
}

// A payment reference like PAY2612-K7M4QX
function new_payment_reference(PDO $db): string
{
    $letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    $exists = $db->prepare('SELECT 1 FROM payments WHERE reference = ?');
    do {
        $code = '';
        for ($i = 0; $i < 6; $i++) {
            $code .= $letters[random_int(0, strlen($letters) - 1)];
        }
        $reference = rule('paymentRefPrefix') . date('ym') . '-' . $code;
        $exists->execute([$reference]);
    } while ($exists->fetch());
    return $reference;
}

function booking_is_paid(PDO $db, int $bookingId): bool
{
    $stmt = $db->prepare("SELECT COUNT(*) FROM payments WHERE booking_id = ? AND status = 'Paid'");
    $stmt->execute([$bookingId]);
    return (int) $stmt->fetchColumn() > 0;
}

// ---- starting a payment -----------------------------------------------------

// Opens a new payment for the booking. An unfinished earlier attempt is closed first, so
// only one payment is open at a time.
function start_payment(PDO $db, array $booking, array $customer): array
{
    $provider = payment_provider();
    $db->beginTransaction();
    $db->prepare("UPDATE payments SET status = 'Cancelled', failure_reason = ? WHERE booking_id = ? AND status = 'Created'")
        ->execute([t('payment.replaced'), $booking['id']]);
    $reference = new_payment_reference($db);
    $db->prepare('INSERT INTO payments (reference, booking_id, provider, amount, currency) VALUES (?,?,?,?,?)')
        ->execute([$reference, $booking['id'], $provider, booking_amount($booking), rule('paymentCurrency')]);
    $db->commit();

    $payment = ['id' => (int) $db->lastInsertId(), 'reference' => $reference, 'amount' => booking_amount($booking)];
    return [$payment, checkout_for($provider, $payment, $booking, $customer)];
}

// What the browser must do to reach the gateway: open a page (GET) or post a form to it (POST).
function checkout_for(string $provider, array $payment, array $booking, array $customer): array
{
    $result = '/payment/result/' . $payment['reference'];
    if ($provider === 'test') {
        return ['method' => 'GET', 'url' => '/test-gateway/' . $payment['reference'], 'fields' => new stdClass()];
    }

    $settings = payhere_settings();
    $amount = number_format($payment['amount'], 2, '.', '');
    $names = preg_split('/\s+/', trim($booking['full_name']), 2);
    $hash = strtoupper(md5($settings['merchant_id'] . $payment['reference'] . $amount . rule('paymentCurrency')
        . strtoupper(md5($settings['secret']))));
    return [
        'method' => 'POST',
        'url' => $settings['checkout_url'],
        'fields' => [
            'merchant_id' => $settings['merchant_id'],
            'return_url' => site_url() . $result,
            'cancel_url' => site_url() . $result,
            'notify_url' => site_url() . '/api/payments/notify/payhere',
            'order_id' => $payment['reference'],
            'items' => $booking['package_title'],
            'currency' => rule('paymentCurrency'),
            'amount' => $amount,
            'first_name' => $names[0],
            'last_name' => isset($names[1]) ? $names[1] : $names[0],
            'email' => $booking['email'],
            'phone' => ltrim($booking['phone'], '+'),
            // PayHere asks for an address, which this site does not collect yet
            'address' => 'Sri Lanka',
            'city' => 'Colombo',
            'country' => 'Sri Lanka',
            'hash' => $hash,
        ],
    ];
}

// ---- messages from the gateway -----------------------------------------------

function test_signature(string $secret, array $d): string
{
    $parts = [$d['payment_reference'] ?? '', $d['amount'] ?? '', $d['currency'] ?? '', $d['status'] ?? '',
        $d['transaction_id'] ?? '', $d['card_brand'] ?? '', $d['card_last4'] ?? ''];
    return hash_hmac('sha256', implode('|', $parts), $secret);
}

// A message the test gateway sends to the site, with its signature added.
function signed_test_message(PDO $db, array $d): array
{
    $d['signature'] = test_signature(test_gateway_secret($db), $d);
    return $d;
}

// Checks the signature and turns the provider's fields into one shape, or returns null
// when the message is not genuine.
function read_notification(PDO $db, string $provider, array $d): ?array
{
    if ($provider === 'test') {
        $given = isset($d['signature']) && is_string($d['signature']) ? $d['signature'] : '';
        if (!hash_equals(test_signature(test_gateway_secret($db), $d), $given)) {
            return null;
        }
        $status = ['success' => 'Paid', 'failed' => 'Failed', 'cancelled' => 'Cancelled'][$d['status'] ?? ''] ?? null;
        if ($status === null) {
            return null;
        }
        return [
            'reference' => (string) ($d['payment_reference'] ?? ''),
            'amount' => (float) ($d['amount'] ?? 0),
            'currency' => (string) ($d['currency'] ?? ''),
            'status' => $status,
            'card_brand' => $d['card_brand'] ?? null,
            'card_last4' => $d['card_last4'] ?? null,
            'provider_ref' => $d['transaction_id'] ?? null,
            'reason' => $d['reason'] ?? null,
        ];
    }

    $settings = payhere_settings();
    foreach (['merchant_id', 'order_id', 'payhere_amount', 'payhere_currency', 'status_code', 'md5sig'] as $field) {
        if (!isset($d[$field]) || !is_string($d[$field])) {
            return null;
        }
    }
    $expected = strtoupper(md5($d['merchant_id'] . $d['order_id'] . $d['payhere_amount'] . $d['payhere_currency']
        . $d['status_code'] . strtoupper(md5($settings['secret']))));
    if ($d['merchant_id'] !== $settings['merchant_id'] || !hash_equals($expected, strtoupper($d['md5sig']))) {
        return null;
    }
    // PayHere status codes: 2 paid, 0 still pending, -1 cancelled, -2 failed, -3 charged back
    $status = ['2' => 'Paid', '0' => 'Created', '-1' => 'Cancelled', '-2' => 'Failed', '-3' => 'Failed'][$d['status_code']] ?? 'Failed';
    return [
        'reference' => $d['order_id'],
        'amount' => (float) $d['payhere_amount'],
        'currency' => $d['payhere_currency'],
        'status' => $status,
        'card_brand' => $d['method'] ?? null,
        'card_last4' => isset($d['card_no']) ? substr(preg_replace('/\D/', '', $d['card_no']), -4) : null,
        'provider_ref' => $d['payment_id'] ?? null,
        'reason' => $d['status_message'] ?? null,
    ];
}

function log_payment_event(PDO $db, ?int $paymentId, string $provider, bool $signatureOk, string $note): void
{
    $db->prepare('INSERT INTO payment_events (payment_id, provider, signature_ok, note) VALUES (?,?,?,?)')
        ->execute([$paymentId, $provider, $signatureOk ? 1 : 0, mb_substr($note, 0, 200)]);
}

// Handles one message from the gateway. Returns [http status, text for the gateway].
// Safe to run twice with the same message: a payment that is already settled is left alone.
function handle_notification(PDO $db, string $provider, array $data): array
{
    if ($provider !== payment_provider()) {
        return [404, 'Unknown gateway'];
    }
    $n = read_notification($db, $provider, $data);
    if ($n === null) {
        log_payment_event($db, null, $provider, false, 'rejected: signature did not match');
        return [400, 'Invalid signature'];
    }

    $db->exec('BEGIN IMMEDIATE'); // one message at a time per payment, so a repeat cannot pay twice
    $stmt = $db->prepare('SELECT * FROM payments WHERE reference = ? AND provider = ?');
    $stmt->execute([$n['reference'], $provider]);
    $payment = $stmt->fetch();
    if (!$payment) {
        $db->exec('ROLLBACK');
        log_payment_event($db, null, $provider, true, 'rejected: unknown payment ' . $n['reference']);
        return [404, 'Unknown payment'];
    }
    if (abs($n['amount'] - $payment['amount']) > 0.005 || $n['currency'] !== $payment['currency']) {
        $db->exec('ROLLBACK');
        log_payment_event($db, (int) $payment['id'], $provider, true, 'rejected: amount or currency did not match');
        return [400, 'Amount mismatch'];
    }

    if ($payment['status'] !== 'Created' || $n['status'] === 'Created') {
        $note = $payment['status'] === $n['status'] ? 'repeat of a message already handled' : 'ignored: payment is already ' . $payment['status'];
        $db->exec('COMMIT');
        log_payment_event($db, (int) $payment['id'], $provider, true, $note);
        return [200, 'OK'];
    }

    if ($n['status'] === 'Paid') {
        $db->prepare("UPDATE payments SET status = 'Paid', paid_at = datetime('now'), card_brand = ?, card_last4 = ?, provider_ref = ? WHERE id = ?")
            ->execute([$n['card_brand'], $n['card_last4'], $n['provider_ref'], $payment['id']]);
        $db->prepare("UPDATE bookings SET status = 'Confirmed' WHERE id = ? AND status = 'Pending'")->execute([$payment['booking_id']]);
    } else {
        $db->prepare('UPDATE payments SET status = ?, failure_reason = ?, provider_ref = ? WHERE id = ?')
            ->execute([$n['status'], $n['reason'], $n['provider_ref'], $payment['id']]);
    }
    $db->exec('COMMIT');
    log_payment_event($db, (int) $payment['id'], $provider, true, 'payment ' . strtolower($n['status']));
    return [200, 'OK'];
}

// ---- what the API shows --------------------------------------------------------

function payment_view(array $p): array
{
    return [
        'reference' => $p['reference'],
        'amount' => (int) $p['amount'],
        'currency' => $p['currency'],
        'status' => $p['status'],
        'provider' => $p['provider'],
        'cardBrand' => $p['card_brand'],
        'cardLast4' => $p['card_last4'],
        'failureReason' => $p['failure_reason'],
        'createdAt' => $p['created_at'],
        'paidAt' => $p['paid_at'],
    ];
}
