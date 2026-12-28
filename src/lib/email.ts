/** Zuerst die Länge prüfen: Das Muster rechnet bei sehr langen Eingaben sonst sekundenlang (ReDoS). */
export function isValidEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
