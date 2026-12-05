// Formats the card fields on the test gateway page as the customer types.
(function () {
  var number = document.getElementById('card_number');
  var expiry = document.getElementById('expiry');
  var cvc = document.getElementById('cvc');

  function digits(value) {
    return value.replace(/\D/g, '');
  }

  // Put the cursor after the same number of digits it was after before the text changed.
  function setValue(input, text, digitsBefore) {
    input.value = text;
    var seen = 0;
    var pos = 0;
    while (pos < text.length && seen < digitsBefore) {
      if (/\d/.test(text.charAt(pos))) {
        seen++;
      }
      pos++;
    }
    input.setSelectionRange(pos, pos);
  }

  function digitsBeforeCursor(input) {
    return digits(input.value.slice(0, input.selectionStart)).length;
  }

  number.addEventListener('input', function () {
    var before = digitsBeforeCursor(number);
    var all = digits(number.value).slice(0, 16);
    setValue(number, all.replace(/(\d{4})(?=\d)/g, '$1 '), before);
  });

  expiry.addEventListener('input', function (event) {
    var deleting = event.inputType && event.inputType.indexOf('delete') === 0;
    var all = digits(expiry.value).slice(0, 4);
    // a first digit of 2 to 9 can only be a month from 02 to 09
    if (all.length === 1 && all > '1') {
      all = '0' + all;
    }
    // a month can't be 13 or more, so that digit is dropped
    if (all.length >= 2 && all.slice(0, 2) > '12') {
      all = all.slice(0, 1) + all.slice(2);
    }
    var text = all;
    if (all.length > 2 || (all.length === 2 && !deleting)) {
      text = all.slice(0, 2) + '/' + all.slice(2);
    }
    expiry.value = text;
  });

  // a test card in the list fills the card fields in one click
  var holder = document.getElementById('holder');
  Array.prototype.forEach.call(document.querySelectorAll('.tc'), function (button) {
    button.addEventListener('click', function () {
      number.value = button.getAttribute('data-number');
      expiry.value = '12/30';
      cvc.value = '123';
      (holder.value ? document.querySelector('.pay') : holder).focus();
    });
  });

  cvc.addEventListener('input', function () {
    cvc.value = digits(cvc.value).slice(0, 4);
  });
})();
