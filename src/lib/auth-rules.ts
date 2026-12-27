export const MIN_PASSWORD_LENGTH = 8;

export function validateEmail(email: string): string | null {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && email.length <= 255
    ? null
    : "Entrez une adresse e-mail valide.";
}

export function validatePassword(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH)
    return `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`;
  if (password.length > 72) return "Le mot de passe est trop long (72 caractères maximum).";
  return null;
}

export function validateName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return "Entrez votre nom.";
  if (trimmed.length > 100) return "Le nom est trop long (100 caractères maximum).";
  return null;
}

export function authErrorMessage(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "E-mail ou mot de passe incorrect.";
  if (m.includes("email not confirmed"))
    return "Votre e-mail n’est pas encore confirmé. Ouvrez le lien reçu par e-mail.";
  if (m.includes("rate limit") || m.includes("security purposes"))
    return "Trop de tentatives. Patientez un instant puis réessayez.";
  if (m.includes("weak") || m.includes("pwned"))
    return "Ce mot de passe est trop faible. Choisissez-en un autre.";
  if (m.includes("same password") || m.includes("different from the old"))
    return "Choisissez un mot de passe différent de l’ancien.";
  return "Une erreur est survenue. Réessayez.";
}
