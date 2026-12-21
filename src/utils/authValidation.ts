// Strict email & password validation helpers for Login & Register forms

const BLOCKED_EMAIL_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'testing.com',
  'fake.com',
  'fakemail.com',
  'email.com',
  'mail.test',
  'abc.com',
  'abcd.com',
  'asdf.com',
  'asd.com',
  'qwe.com',
  'qwerty.com',
  'xxx.com',
  'aaa.com',
  'domain.com',
  'sample.com',
  'mailinator.com',
  'tempmail.com',
  'temp-mail.org',
  'guerrillamail.com',
  'yopmail.com',
  '10minutemail.com',
  'trashmail.com',
  'dispostable.com',
  'maildrop.cc',
  'sharklasers.com',
  'throwawaymail.com',
]);

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,12}$/;

export function validateEmail(rawEmail: string): { valid: boolean; error: string | null } {
  const email = rawEmail.trim().toLowerCase();

  if (!email) {
    return { valid: false, error: 'Alamat email wajib diisi.' };
  }

  if (email.length > 254) {
    return { valid: false, error: 'Alamat email terlalu panjang.' };
  }

  if (/\s/.test(email)) {
    return { valid: false, error: 'Alamat email tidak boleh mengandung spasi.' };
  }

  if (!EMAIL_REGEX.test(email)) {
    return { valid: false, error: 'Format email tidak valid. Gunakan contoh: nama@gmail.com.' };
  }

  const [localPart, domain] = email.split('@');
  if (!localPart || !domain) {
    return { valid: false, error: 'Format email tidak valid.' };
  }

  if (localPart.startsWith('.') || localPart.endsWith('.') || localPart.includes('..')) {
    return { valid: false, error: 'Format nama email tidak valid.' };
  }

  if (localPart.length < 2) {
    return { valid: false, error: 'Nama email minimal 2 karakter.' };
  }

  const domainParts = domain.split('.');
  if (domainParts.some((p) => !p || p.startsWith('-') || p.endsWith('-'))) {
    return { valid: false, error: 'Domain email tidak valid.' };
  }

  const domainName = domainParts[0];
  if (domainName.length < 2) {
    return { valid: false, error: 'Domain email tidak valid.' };
  }

  if (BLOCKED_EMAIL_DOMAINS.has(domain)) {
    return {
      valid: false,
      error: 'Gunakan alamat email aktif yang valid (bukan email contoh atau sementara).',
    };
  }

  // Reject identical local part & domain name placeholder like tes@tes.com
  if (/^(.)\1{2,}$/.test(localPart) || /^(.)\1{2,}$/.test(domainName)) {
    return { valid: false, error: 'Alamat email terlihat tidak valid.' };
  }

  return { valid: true, error: null };
}

export interface PasswordRuleStatus {
  minLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  isValid: boolean;
}

export function checkPasswordRules(password: string): PasswordRuleStatus {
  const minLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9\s]/.test(password);

  return {
    minLength,
    hasUpper,
    hasLower,
    hasNumber,
    hasSpecial,
    isValid: minLength && hasUpper && hasLower && hasNumber && hasSpecial,
  };
}

export function validatePassword(password: string): { valid: boolean; error: string | null } {
  if (!password) {
    return { valid: false, error: 'Password wajib diisi.' };
  }
  const rules = checkPasswordRules(password);
  if (!rules.minLength) {
    return { valid: false, error: 'Password minimal 8 karakter.' };
  }
  if (!rules.hasUpper) {
    return { valid: false, error: 'Password harus memiliki minimal 1 huruf kapital (A-Z).' };
  }
  if (!rules.hasLower) {
    return { valid: false, error: 'Password harus memiliki minimal 1 huruf biasa (a-z).' };
  }
  if (!rules.hasNumber) {
    return { valid: false, error: 'Password harus memiliki minimal 1 angka (0-9).' };
  }
  if (!rules.hasSpecial) {
    return {
      valid: false,
      error: 'Password harus memiliki minimal 1 karakter khusus (misal: !@#$%&*).',
    };
  }
  return { valid: true, error: null };
}
