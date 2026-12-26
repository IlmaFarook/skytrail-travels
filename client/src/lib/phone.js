import { isValidPhoneNumber, parsePhoneNumberFromString } from 'libphonenumber-js';

// phone numbers are kept in international form, like +94771234567
export function phoneValid(value) {
  return isValidPhoneNumber(value);
}

export function formatPhone(value) {
  return parsePhoneNumberFromString(value)?.formatInternational() || value;
}
