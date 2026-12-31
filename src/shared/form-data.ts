export const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
};

export const looksLikeEmail = (email: string) => email.length < 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
