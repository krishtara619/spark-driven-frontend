// The server decides (HLD §27); these only stop a wrong value while it is typed.
const STATES = "AN|AP|AR|AS|BR|CG|CH|DD|DL|DN|GA|GJ|HP|HR|JH|JK|KA|KL|LA|LD|MH|ML|MN|MP|MZ|NL|OD|OR|PB|PY|RJ|SK|TG|TN|TR|TS|UA|UK|UP|WB";

export const MOBILE_PATTERN = "[6-9][0-9]{9}|\\+91[6-9][0-9]{9}|\\+(?!91)[1-9][0-9]{7,14}";
export const MOBILE_HINT = "10 digits starting with 6, 7, 8 or 9. Another country: + and its code.";
export const VEHICLE_PATTERN = `(${STATES})[0-9]{1,2}[A-Z]{0,3}[0-9]{4}|[0-9]{2}BH[0-9]{4}[A-Z]{1,2}`;
export const VEHICLE_HINT = "Indian vehicle number, like HR55AB1234 or 22BH1234AA.";

const MOBILE = new RegExp(`^(?:${MOBILE_PATTERN})$`);
const VEHICLE = new RegExp(`^(?:${VEHICLE_PATTERN})$`);

/** Digits only, never an 11th; a leading + keeps a country code. */
export function typedMobile(raw: string): string {
  const plus = raw.trim().startsWith("+");
  let digits = raw.replace(/\D/g, "");
  if (plus) return `+${digits.slice(0, digits.startsWith("91") ? 12 : 15)}`;
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
}

/** Capital letters and digits only. */
export const typedVehicle = (raw: string): string => raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11);

export const validMobile = (v: string): boolean => MOBILE.test(v);
export const validVehicle = (v: string): boolean => VEHICLE.test(v);
