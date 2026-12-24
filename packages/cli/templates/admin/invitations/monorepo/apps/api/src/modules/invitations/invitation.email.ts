/**
 * The invitation email, in the app's default locale: the invitee has not
 * chosen a language yet. Edit the text in `convites.email` of the messages
 * (plain {placeholders} only, no plurals) and the layout here. The link is the
 * only part the flow depends on.
 *
 * The locale and the messages are the web app's, compiled into the API: a
 * change there needs a new build of the API too.
 */
import type { Invitation } from '@prisma/client'
import { defaultLocale, timeZone } from '../../../../web/src/i18n/config'
import en from '../../../../web/messages/en.json'
import es from '../../../../web/messages/es.json'
import ptBR from '../../../../web/messages/pt-BR.json'

const TEXT = { 'pt-BR': ptBR.convites.email, en: en.convites.email, es: es.convites.email }[defaultLocale]

/**
 * The public URL of the app: the accept link must not come from a request's
 * Host header. NEXTAUTH_URL is the web app's public URL (root .env).
 */
function appUrl(): string {
  const url = process.env.NEXTAUTH_URL
  if (!url) throw new Error('Set NEXTAUTH_URL: invitation links are built from it')
  return url.replace(/\/+$/, '')
}

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export function invitationEmail(invitation: Pick<Invitation, 'name' | 'expiresAt'>, token: string) {
  const link = `${appUrl()}/convite/${encodeURIComponent(token)}`
  const values: Record<string, string> = {
    app: process.env.NEXT_PUBLIC_APP_NAME || new URL(link).host,
    name: invitation.name ?? '',
    date: new Intl.DateTimeFormat(defaultLocale, { dateStyle: 'long', timeZone }).format(invitation.expiresAt),
  }
  const t = (key: keyof typeof TEXT) => TEXT[key].replace(/\{(\w+)\}/g, (whole, name: string) => values[name] ?? whole)

  const greeting = t(invitation.name ? 'greeting' : 'greetingNoName')
  const closing = `${t('expires')} ${t('ignore')}`
  return {
    subject: t('subject'),
    text: `${greeting}\n\n${t('intro')} ${t('action')}:\n${link}\n\n${closing}`,
    html: `<p>${escapeHtml(greeting)}</p><p>${escapeHtml(t('intro'))}</p><p><a href="${escapeHtml(link)}">${escapeHtml(t('action'))}</a></p><p>${escapeHtml(closing)}</p>`,
  }
}
