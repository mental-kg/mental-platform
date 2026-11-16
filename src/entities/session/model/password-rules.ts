export function newPasswordIssue(password: string, repeated: string) {
  const length = Array.from(password).length;
  if (length < 8 || length > 128 || password.trim() !== password)
    return 'Введите от 8 до 128 символов без пробелов в начале и конце.';
  if (password !== repeated) return 'Пароли должны совпадать.';
  return undefined;
}
