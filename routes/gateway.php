<?php
// The built-in test gateway: a stand-in for a real payment page, so the whole payment flow
// can be tried without an account or real money. It only accepts the test cards listed on
// the page, and it never keeps a card number. Its result reaches the site as a signed
// message, handled by the same code a real gateway's message goes through.

if (strpos($path, '/test-gateway/') !== 0) {
    return;
}

function gateway_card($number)
{
    // test card => [outcome, brand, reason]
    $cards = [
        '4242424242424242' => ['success', 'Visa', null],
        '5555555555554444' => ['success', 'Mastercard', null],
        '4000000000000002' => ['failed', 'Visa', t('gateway.declined')],
        '4000000000009995' => ['failed', 'Visa', t('gateway.insufficient')],
    ];
    return isset($cards[$number]) ? $cards[$number] : null;
}

function gateway_page($title, $body)
{
    header('Content-Type: text/html; charset=utf-8');
    // this page carries its own style and may only load its own small script
    header("Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
    header('Cache-Control: no-store');
    echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
        . '<meta name="robots" content="noindex, nofollow"><link rel="icon" href="data:,"><title>' . htmlspecialchars($title) . '</title><style>'
        . 'body{margin:0;font-family:system-ui,sans-serif;background:#eef2f7;color:#14202e;line-height:1.45}'
        . 'main{max-width:56rem;margin:1.25rem auto;padding:0 1rem}'
        . '.banner{background:#14202e;color:#fff;padding:.8rem 1.25rem;border-radius:.6rem .6rem 0 0;display:flex;justify-content:space-between;align-items:center;gap:1rem;font-weight:600}'
        . '.pill{background:#fff7e0;color:#6b4a00;border-radius:2rem;padding:.15rem .7rem;font-size:.78rem;font-weight:600;white-space:nowrap}'
        . '.card{background:#fff;border:1px solid #d0dae7;border-top:0;border-radius:0 0 .6rem .6rem;overflow:hidden}'
        . '.cols{display:grid;grid-template-columns:5fr 6fr}@media(max-width:44rem){.cols{grid-template-columns:1fr}.side{order:2;border-right:0;border-top:1px solid #d0dae7}}'
        . '.side{background:#f4f7fb;padding:1.25rem;border-right:1px solid #d0dae7}.main-col{padding:1.25rem 1.5rem}'
        . '.small-label{color:#556275;font-size:.8rem;text-transform:uppercase;letter-spacing:.08em;margin:0}'
        . '.total{font-size:2rem;font-weight:700;margin:.1rem 0 .75rem;color:#0f4c98}'
        . 'dl{display:grid;grid-template-columns:auto 1fr;gap:.2rem 1rem;margin:0;font-size:.92rem}dt{color:#556275}dd{margin:0;font-weight:600;text-align:right}'
        . 'h2{font-size:.8rem;text-transform:uppercase;letter-spacing:.08em;color:#556275;margin:1.1rem 0 .4rem}'
        . '.tc{display:flex;width:100%;justify-content:space-between;gap:.75rem;align-items:center;padding:.4rem .6rem;margin-bottom:.3rem;background:#fff;color:inherit;border:1px solid #d0dae7;border-radius:.35rem;font:inherit;font-size:.85rem;cursor:pointer;text-align:left}'
        . '.tc:hover,.tc:focus-visible{border-color:#0f4c98;background:#eef4fc}.tc code{font-family:ui-monospace,monospace;white-space:nowrap}.tc span{color:#556275;text-align:right}'
        . '.hint{font-size:.8rem;color:#556275;margin:.5rem 0 0}'
        . 'label{display:block;font-weight:600;font-size:.9rem;margin:.75rem 0 .25rem}label:first-of-type{margin-top:0}'
        . 'input{width:100%;box-sizing:border-box;padding:.6rem .7rem;font:inherit;border:1px solid #8795a8;border-radius:.4rem}input:focus{outline:2px solid #0f4c98;outline-offset:1px;border-color:#0f4c98}'
        . '.row{display:flex;gap:.75rem}.row label{margin-top:.75rem}.row>div{flex:1}'
        . 'button{font:inherit}.pay{width:100%;margin-top:1.1rem;padding:.8rem 1rem;font-weight:700;background:#0f4c98;color:#fff;border:0;border-radius:.4rem;cursor:pointer}.pay:hover{background:#0c3d7a}'
        . '.cancel{display:block;margin:.6rem auto 0;background:none;border:0;color:#0f4c98;text-decoration:underline;cursor:pointer;padding:.3rem}'
        . '.error{background:#fbe9ec;border:1px solid #c0182d;color:#7a0f1d;padding:.5rem .8rem;border-radius:.4rem;margin-bottom:.75rem;font-size:.9rem}'
        . 'table{width:100%;border-collapse:collapse;font-size:.85rem}td{padding:.15rem 0}code{font-family:ui-monospace,monospace}'
        . 'a{color:#0f4c98}'
        . '</style></head><body><main>' . $body . '</main><script src="/test-gateway/form.js"></script></body></html>';
    exit;
}

if (payment_provider() !== 'test') {
    http_response_code(404);
    gateway_page(t('meta.not_found.title'), '<div class="card"><p>' . htmlspecialchars(t('error.not_found')) . '</p></div>');
}

if ($path === '/test-gateway/form.js') {
    header('Content-Type: text/javascript; charset=utf-8');
    header('Cache-Control: no-cache');
    readfile(__DIR__ . '/gateway-form.js');
    exit;
}

$reference = substr($path, strlen('/test-gateway/'));
$stmt = $db->prepare('SELECT pa.*, p.title AS package_title FROM payments pa
    JOIN bookings b ON pa.booking_id = b.id JOIN packages p ON b.package_id = p.id
    WHERE pa.reference = ? AND pa.provider = ?');
$stmt->execute([$reference, 'test']);
$payment = $stmt->fetch();
if (!$payment) {
    http_response_code(404);
    gateway_page(t('meta.not_found.title'), '<div class="card"><p>' . htmlspecialchars(t('payment.not_found')) . '</p></div>');
}
$back = '/payment/result/' . $payment['reference'];

if ($payment['status'] !== 'Created') {
    gateway_page(t('gateway.title'), '<div class="banner">' . htmlspecialchars(t('gateway.title')) . '</div><div class="card"><p>'
        . htmlspecialchars(t('gateway.closed', ['status' => strtolower($payment['status'])])) . '</p><p><a href="' . $back . '">'
        . htmlspecialchars(t('gateway.back')) . '</a></p></div>');
}

// the result goes to the site as a signed message, like a real gateway's would
function gateway_finish($db, $payment, $status, $brand, $last4, $reason, $back)
{
    handle_notification($db, 'test', signed_test_message($db, [
        'payment_reference' => $payment['reference'],
        'amount' => (int) $payment['amount'],
        'currency' => $payment['currency'],
        'status' => $status,
        'transaction_id' => 'TEST-' . strtoupper(bin2hex(random_bytes(5))),
        'card_brand' => $brand,
        'card_last4' => $last4,
        'reason' => $reason,
    ]));
    header('Location: ' . $back, true, 303);
    exit;
}

$error = '';
if ($method === 'POST') {
    if (isset($_POST['cancel'])) {
        gateway_finish($db, $payment, 'cancelled', null, null, t('gateway.cancelled'), $back);
    }
    $number = preg_replace('/\D/', '', isset($_POST['card_number']) ? (string) $_POST['card_number'] : '');
    $expiry = isset($_POST['expiry']) ? trim((string) $_POST['expiry']) : '';
    $cvc = isset($_POST['cvc']) ? trim((string) $_POST['cvc']) : '';
    $holder = isset($_POST['holder']) ? trim((string) $_POST['holder']) : '';
    $card = gateway_card($number);

    if ($holder === '') {
        $error = t('gateway.error.name');
    } elseif ($card === null) {
        $error = t('gateway.error.card'); // a real card number is refused here and never kept
    } elseif (!preg_match('#^(0[1-9]|1[0-2])/([0-9]{2})$#', $expiry, $e) || ('20' . $e[2] . $e[1]) < date('Ym')) {
        $error = t('gateway.error.expiry');
    } elseif (!preg_match('/^[0-9]{3,4}$/', $cvc)) {
        $error = t('gateway.error.cvc');
    } else {
        gateway_finish($db, $payment, $card[0], $card[1], substr($number, -4), $card[2], $back);
    }
}

$amount = t('price.lkr', ['amount' => number_format($payment['amount'])]);
$h = 'htmlspecialchars';
$cards = '';
foreach (['4242 4242 4242 4242' => 'gateway.cards.success_visa', '5555 5555 5555 4444' => 'gateway.cards.success_master',
    '4000 0000 0000 0002' => 'gateway.cards.declined', '4000 0000 0000 9995' => 'gateway.cards.insufficient'] as $number => $key) {
    $cards .= '<button type="button" class="tc" data-number="' . $number . '"><code>' . $number . '</code><span>' . $h(t($key)) . '</span></button>';
}
gateway_page(t('gateway.title'),
    '<div class="banner"><span>' . $h(t('gateway.title')) . '</span><span class="pill">' . $h(t('gateway.banner')) . '</span></div><div class="card"><div class="cols"><div class="side">'
    . '<p class="small-label">' . $h(t('gateway.amount')) . '</p><p class="total">' . $h($amount) . '</p>'
    . '<dl><dt>' . $h(t('gateway.pay_to')) . '</dt><dd>' . $h(t('brand')) . '</dd>'
    . '<dt>' . $h(t('gateway.for')) . '</dt><dd>' . $h($payment['package_title']) . '</dd>'
    . '<dt>' . $h(t('gateway.reference')) . '</dt><dd>' . $h($payment['reference']) . '</dd></dl>'
    . '<h2>' . $h(t('gateway.test_cards')) . '</h2>' . $cards
    . '<p class="hint">' . $h(t('gateway.card_hint')) . '</p></div><div class="main-col">'
    . ($error ? '<div class="error" role="alert">' . $h($error) . '</div>' : '')
    . '<form method="post" autocomplete="off" novalidate>'
    . '<label for="holder">' . $h(t('gateway.holder')) . '</label><input id="holder" name="holder" value="' . $h(isset($_POST['holder']) ? (string) $_POST['holder'] : '') . '">'
    . '<label for="card_number">' . $h(t('gateway.card_number')) . '</label><input id="card_number" name="card_number" inputmode="numeric" autocomplete="off" maxlength="19" placeholder="4242 4242 4242 4242">'
    . '<div class="row"><div><label for="expiry">' . $h(t('gateway.expiry')) . '</label><input id="expiry" name="expiry" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="MM/YY"></div>'
    . '<div><label for="cvc">' . $h(t('gateway.cvc')) . '</label><input id="cvc" name="cvc" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="123"></div></div>'
    . '<button class="pay" type="submit" name="pay">' . $h(t('gateway.pay', ['amount' => $amount])) . '</button>'
    . '<button class="cancel" type="submit" name="cancel" value="1" formnovalidate>' . $h(t('gateway.cancel')) . '</button>'
    . '</form><p class="hint">' . $h(t('gateway.banner_detail')) . '</p></div></div></div>');
