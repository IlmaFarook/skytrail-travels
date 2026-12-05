<?php
// payment routes: start a payment, read it back, and receive the gateway's messages

// The customer asks to pay for one of their own bookings. The amount is worked out here.
if ($method === 'POST' && $path === '/api/payments') {
    $user = require_auth();
    $b = body();
    $stmt = $db->prepare('SELECT b.*, p.title AS package_title, p.price FROM bookings b
        JOIN packages p ON b.package_id = p.id WHERE b.id = ? AND b.user_id = ?');
    $stmt->execute([isset($b['booking_id']) ? (int) $b['booking_id'] : 0, $user['id']]);
    $booking = $stmt->fetch();
    if (!$booking) {
        json_response(['error' => t('booking.not_found')], 404);
    }
    if ($booking['status'] !== 'Pending' && $booking['status'] !== 'Confirmed') {
        json_response(['error' => t('payment.not_payable')], 409);
    }
    if (booking_is_paid($db, (int) $booking['id'])) {
        json_response(['error' => t('payment.already_paid')], 409);
    }
    if (booking_amount($booking) <= 0) {
        json_response(['error' => t('payment.not_payable')], 409);
    }

    [$payment, $checkout] = start_payment($db, $booking, $user);
    json_response(['reference' => $payment['reference'], 'amount' => $payment['amount'], 'checkout' => $checkout], 201);
}

// One of your own payments with its booking, for the result page and the receipt.
if ($method === 'GET' && preg_match('#^/api/payments/(' . rule('paymentRefPrefix') . '[0-9]{4}-[A-Z0-9]{6})$#', $path, $m)) {
    $user = require_auth();
    $stmt = $db->prepare('SELECT pa.*, b.reference AS booking_reference, b.full_name, b.email, b.travel_date, b.travellers,
            p.title AS package_title, d.name AS destination_name, d.country AS destination_country
        FROM payments pa JOIN bookings b ON pa.booking_id = b.id JOIN packages p ON b.package_id = p.id
        JOIN destinations d ON p.destination_id = d.id
        WHERE pa.reference = ? AND b.user_id = ?');
    $stmt->execute([$m[1], $user['id']]);
    $row = $stmt->fetch();
    if (!$row) {
        json_response(['error' => t('payment.not_found')], 404);
    }
    json_response(payment_view($row) + [
        'bookingId' => (int) $row['booking_id'],
        'bookingReference' => $row['booking_reference'],
        'customer' => $row['full_name'],
        'email' => $row['email'],
        'package' => $row['package_title'],
        'destination' => $row['destination_name'] . ', ' . $row['destination_country'],
        'travelDate' => $row['travel_date'],
        'travellers' => (int) $row['travellers'],
        'testMode' => $row['provider'] === 'test',
    ]);
}

// The gateway tells the site how a payment ended. It has no login, so the signature is the proof.
if ($method === 'POST' && preg_match('#^/api/payments/notify/(test|payhere)$#', $path, $m)) {
    [$status, $text] = handle_notification($db, $m[1], $m[1] === 'test' ? body() : $_POST);
    http_response_code($status);
    header('Content-Type: text/plain; charset=utf-8');
    echo $text;
    exit;
}

// all payments, newest first (staff only)
if ($method === 'GET' && $path === '/api/admin/payments') {
    require_admin();
    $rows = $db->query('SELECT pa.*, b.reference AS booking_reference, b.full_name, b.email
        FROM payments pa JOIN bookings b ON pa.booking_id = b.id ORDER BY pa.id DESC')->fetchAll();
    json_response(array_map(function ($row) {
        return payment_view($row) + [
            'bookingReference' => $row['booking_reference'],
            'customer' => $row['full_name'],
            'email' => $row['email'],
        ];
    }, $rows));
}
