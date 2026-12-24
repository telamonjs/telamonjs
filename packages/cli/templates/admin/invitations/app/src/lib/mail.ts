/**
 * The app's mail port: every email goes through `sendMail()`. Server-only.
 *
 * REPLACE THE BODY WITH YOUR PROVIDER (SMTP via nodemailer, Resend, SES...).
 * The default only logs the message to the server console, so invitations
 * work in development without an account anywhere: the accept link shows up
 * in the `pnpm dev` output.
 */
import type { Prisma } from '@prisma/client'

export interface MailMessage {
  to: string
  subject: string
  html: string
  text: string
}

/**
 * Rejects when the message was not taken: the caller then stores nothing.
 * `tx` is the caller's open transaction: an app that queues its email (an
 * outbox table) writes through it, so the message is saved together with the
 * rows it is about. A mail server has no use for it.
 */
export async function sendMail(message: MailMessage, _options: { tx?: Prisma.TransactionClient } = {}): Promise<void> {
  console.info(
    `[mail] (console sender: replace src/lib/mail.ts with your provider)\n` +
      `  to: ${message.to}\n  subject: ${message.subject}\n\n${message.text}\n`
  )
}
