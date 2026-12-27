const en = {
  open: 'Contact support',
  title: 'How can we help?',
  message: 'Your message',
  send: 'Send',
  close: 'Close',
  required: 'Write a message first.',
  sending: 'Sending…',
  sent: 'Thank you, we have your message.',
  failed: 'The message was not sent. Try again.',
  signedOut: 'Sign in to write to us.',
}
const uk: typeof en = {
  open: 'Написати в підтримку',
  title: 'Чим допомогти?',
  message: 'Ваше повідомлення',
  send: 'Надіслати',
  close: 'Закрити',
  required: 'Спершу напишіть повідомлення.',
  sending: 'Надсилаємо…',
  sent: 'Дякуємо, ми отримали повідомлення.',
  failed: 'Повідомлення не надіслано. Спробуйте ще раз.',
  signedOut: 'Увійдіть, щоб написати нам.',
}
const ALL: Record<string, typeof en> = { en, uk }

/** The host may offer more languages than this remote: `uk-UA` gets `uk`, and `ja` gets `en`. */
export function messagesFor(locale: string) {
  const language = locale.split('-')[0]!.toLowerCase()
  const lang = language in ALL ? language : 'en'
  return { lang, t: ALL[lang]! }
}
