/** A form field's text as typed, or "" when the field is missing or holds a file. */
export function typed(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}
