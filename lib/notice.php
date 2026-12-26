<?php
// A stand-alone page for messages the React site cannot show (unknown payment link, finished payment, missing file).
// It has its own style, no scripts and no outside files.

function notice_page($code, $heading, $text, $links)
{
    $h = 'htmlspecialchars';
    $buttons = '';
    foreach ($links as $i => [$href, $label]) {
        $buttons .= '<a class="btn ' . ($i === 0 ? 'main' : 'alt') . '" href="' . $h($href) . '">' . $h($label) . '</a>';
    }
    header('Content-Type: text/html; charset=utf-8');
    header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; frame-ancestors 'none'");
    header('Cache-Control: no-store');
    echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
        . '<meta name="robots" content="noindex, nofollow"><link rel="icon" href="data:,"><title>' . $h($heading) . '</title><style>'
        . 'body{margin:0;font-family:system-ui,sans-serif;background:#eef2f7;color:#14202e;line-height:1.45}'
        . 'main{max-width:56rem;margin:0 auto;padding:0 1rem}'
        . '.notice{max-width:34rem;margin:10vh auto 0;text-align:center;background:#fff;border:1px solid #d0dae7;border-radius:1.4rem;padding:2.2rem 1.5rem 2rem;box-shadow:6px 6px 0 #14202e}'
        . '.code{font-size:clamp(3.6rem,20vw,6rem);font-weight:700;line-height:1;margin:0 0 .4rem;color:#0f4c98}'
        . 'h1{font-size:clamp(1.4rem,5vw,1.9rem);margin:0 0 .6rem}.notice p{margin:0 0 1.4rem;color:#556275}.notice .code{margin:0 0 .4rem;color:#0f4c98}'
        . '.actions{display:flex;flex-wrap:wrap;justify-content:center;gap:.7rem}'
        . '.btn{display:inline-block;padding:.75rem 1.4rem;border-radius:2rem;font-weight:700;text-decoration:none;border:1.5px solid #14202e}'
        . '.btn.main{background:#c4512b;color:#fff}.btn.alt{background:#fff;color:#14202e}.btn:hover{opacity:.9}'
        . '@media(max-width:30rem){.btn{flex:1 1 100%}}'
        . '</style></head><body><main><div class="notice"><p class="code" aria-hidden="true">' . $h($code) . '</p><h1>' . $h($heading) . '</h1><p>' . $h($text)
        . '</p><div class="actions">' . $buttons . '</div></div></main></body></html>';
    exit;
}

function notice_not_found()
{
    notice_page('404', t('notice.not_found_heading'), t('notice.not_found_text'), [['/', t('notice.go_home')], ['/destinations', t('notice.go_browse')]]);
}
