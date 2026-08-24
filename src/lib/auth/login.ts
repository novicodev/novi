const GENERIC_LOGIN_ERROR =
  "No pudimos iniciar sesión. Revisa tu correo y contraseña.";

/** Keep provider, configuration, and account-enumeration details out of the UI. */
export function getLoginErrorMessage(error: unknown): string {
  void error;
  return GENERIC_LOGIN_ERROR;
}
