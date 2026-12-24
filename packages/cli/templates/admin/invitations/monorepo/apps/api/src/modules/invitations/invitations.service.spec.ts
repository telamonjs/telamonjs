import { BadGatewayException, BadRequestException, ConflictException, ForbiddenException, GoneException, Logger } from '@nestjs/common'
import { hashApiKey } from '@telamonjs/auth'
import { defaultLocale, timeZone } from '../../../../web/src/i18n/config'
import { invitationEmail } from './invitation.email'
import { InvitationsService, MAX_RESENDS, invitationStatus } from './invitations.service'
import type { MailSender } from '../mail/mail.module'
import type { PrismaService } from '../../common/prisma/prisma.service'
import type { AuthUser } from '../../common/guards/jwt-auth.guard'

// Holds invitations.write and users.read, not the admin role
const inviter = {
  id: 'u1',
  email: 'op@example.com',
  role: { id: 'r-op', code: 'operator' },
  roles: [{ id: 'r-op', code: 'operator' }],
  permissions: ['invitations.write', 'users.read'],
} as AuthUser

/** What Prisma throws: P2002 breaks a unique, P2025 matches no row. */
const prismaError = (code: string) => Object.assign(new Error(code), { name: 'PrismaClientKnownRequestError', code })

const DAY = 24 * 60 * 60 * 1000
const row = (over: Record<string, unknown> = {}) => ({
  id: 'i1',
  tokenHash: 'hash',
  email: 'new@example.com',
  pendingEmail: 'new@example.com',
  name: 'New',
  roleIds: ['r1'],
  status: 'PENDING',
  expiresAt: new Date(Date.now() + DAY),
  acceptedAt: null,
  resendCount: 0,
  invitedById: 'u1',
  userId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...over,
})

function setup() {
  // The stored invitation. Like the database, a transaction that throws leaves it as it was
  const db = { invitation: row() }
  const client = {
    role: {
      // every requested role exists
      count: jest.fn().mockImplementation(({ where }) => Promise.resolve(where.id.in.length)),
      // canGrant reads codes and permissions (r1 holds users.read; r-admin is the admin role)
      findMany: jest.fn().mockImplementation(({ where, select }) =>
        Promise.resolve(
          select.permissions
            ? where.id.in.map((id: string) =>
                id === 'r-admin'
                  ? { code: 'admin', permissions: [{ permission: { code: 'invitations.write' } }] }
                  : { code: 'editor', permissions: [{ permission: { code: 'users.read' } }] }
              )
            : [{ id: 'r1', name: 'Editor' }]
        )
      ),
    },
    permission: { findMany: jest.fn().mockResolvedValue([]) },
    user: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 'u2', email: 'new@example.com' }),
    },
    invitation: {
      findUnique: jest.fn().mockImplementation(() => Promise.resolve(db.invitation)),
      create: jest.fn().mockImplementation(({ data }) => Promise.resolve(row(data))),
      update: jest.fn().mockImplementation(({ data }) => Promise.resolve((db.invitation = { ...db.invitation, ...data }))),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    $transaction: jest.fn(),
  }
  client.$transaction.mockImplementation(async (fn: (tx: typeof client) => unknown) => {
    const before = db.invitation
    try {
      return await fn(client)
    } catch (error) {
      db.invitation = before
      throw error
    }
  })
  const mail = { send: jest.fn().mockResolvedValue(undefined) }
  const service = new InvitationsService({ client } as unknown as PrismaService, mail as MailSender)
  return { client, db, mail, service }
}

beforeAll(() => {
  process.env.NEXTAUTH_URL = 'https://app.example.com/'
})

describe('InvitationsService', () => {
  it('invitationStatus() reads a pending row past its expiry as EXPIRED', () => {
    expect(invitationStatus({ status: 'PENDING', expiresAt: new Date(Date.now() - 1) })).toBe('EXPIRED')
    expect(invitationStatus({ status: 'PENDING', expiresAt: new Date(Date.now() + DAY) })).toBe('PENDING')
    expect(invitationStatus({ status: 'REVOKED', expiresAt: new Date(Date.now() - 1) })).toBe('REVOKED')
  })

  it('invitationEmail() speaks the default locale of the web app: every placeholder filled, the name escaped', () => {
    const expiresAt = new Date('2026-01-02T12:00:00Z')
    const { subject, text, html } = invitationEmail({ name: '<b>Ana</b>', expiresAt }, 't')
    const date = new Intl.DateTimeFormat(defaultLocale, { dateStyle: 'long', timeZone }).format(expiresAt)
    expect(text).toContain(date)
    expect(html).toContain(date)
    expect(text).toContain('<b>Ana</b>')
    expect(html).not.toContain('<b>')
    expect(subject + text + html).not.toMatch(/\{\w+\}/)
  })

  it('create() stores only the token hash and mails the link carrying the token', async () => {
    const { client, mail, service } = setup()
    const result = await service.create({ email: 'new@example.com', roleIds: ['r1'] }, inviter)

    const { data } = client.invitation.create.mock.calls[0][0]
    const { to, text } = mail.send.mock.calls[0][0]
    const token = /\/convite\/([\w-]+)/.exec(text)?.[1] ?? ''
    expect(to).toBe('new@example.com')
    expect(text).toContain('https://app.example.com/convite/')
    expect(data.tokenHash).toBe(await hashApiKey(token))
    expect(data.expiresAt.getTime()).toBeGreaterThan(Date.now() + 6 * DAY)
    expect(result).not.toHaveProperty('tokenHash')
    expect(result).not.toHaveProperty('pendingEmail')
    expect(result.roles).toEqual([{ id: 'r1', name: 'Editor' }])
  })

  it('create() rejects an unknown role, an existing user and a pending invitation', async () => {
    const unknownRole = setup()
    unknownRole.client.role.count.mockResolvedValue(0)
    await expect(unknownRole.service.create({ email: 'a@a.com', roleIds: ['nope'] }, inviter)).rejects.toThrow(BadRequestException)

    const existingUser = setup()
    existingUser.client.user.findFirst.mockResolvedValue({ id: 'u9' })
    await expect(existingUser.service.create({ email: 'a@a.com' }, inviter)).rejects.toThrow(ConflictException)

    const pending = setup()
    pending.client.invitation.create.mockRejectedValue(prismaError('P2002'))
    await expect(pending.service.create({ email: 'a@a.com' }, inviter)).rejects.toThrow('already has a pending invitation')
    expect(pending.mail.send).not.toHaveBeenCalled()
  })

  it('create() refuses roles beyond the inviter (the admin role) and stores no invitation', async () => {
    const { client, service } = setup()
    await expect(service.create({ email: 'new@example.com', roleIds: ['r-admin'] }, inviter)).rejects.toThrow(ForbiddenException)

    const beyond = { ...inviter, permissions: ['invitations.write'] } as AuthUser
    await expect(service.create({ email: 'new@example.com', roleIds: ['r1'] }, beyond)).rejects.toThrow(ForbiddenException)
    expect(client.invitation.create).not.toHaveBeenCalled()
  })

  it('create() stores nothing when the email cannot be sent', async () => {
    const { client, mail, service } = setup()
    mail.send.mockRejectedValue(new Error('smtp down'))
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {})

    await expect(service.create({ email: 'new@example.com' }, inviter)).rejects.toThrow(BadGatewayException)
    // sent inside the transaction, which rolls the row back
    await expect(client.$transaction.mock.results[0].value).rejects.toThrow(BadGatewayException)
  })

  it('resend() rotates the token and bumps resendCount; an accepted one is refused', async () => {
    const { client, service } = setup()
    await service.resend('i1', inviter)
    const { data } = client.invitation.update.mock.calls[0][0]
    expect(data.tokenHash).not.toBe('hash')
    expect(data.resendCount).toEqual({ increment: 1 })

    const accepted = setup()
    accepted.client.invitation.findUnique.mockResolvedValue(row({ status: 'ACCEPTED' }))
    await expect(accepted.service.resend('i1', inviter)).rejects.toThrow(ConflictException)
  })

  it('resend() keeps the previous link when the email cannot be sent', async () => {
    const { db, mail, service } = setup()
    mail.send.mockRejectedValue(new Error('smtp down'))
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {})

    await expect(service.resend('i1', inviter)).rejects.toThrow(BadGatewayException)
    expect(db.invitation).toMatchObject({ tokenHash: 'hash', resendCount: 0 })
  })

  it('resend() checks the rules again for who resends: the ceiling, the email, the limit of resends', async () => {
    const beyond = setup()
    await expect(beyond.service.resend('i1', { ...inviter, permissions: ['invitations.write'] } as AuthUser)).rejects.toThrow(ForbiddenException)

    const joined = setup()
    joined.client.user.findFirst.mockResolvedValue({ id: 'u9' })
    await expect(joined.service.resend('i1', inviter)).rejects.toThrow(ConflictException)

    const worn = setup()
    worn.db.invitation = row({ resendCount: MAX_RESENDS })
    await expect(worn.service.resend('i1', inviter)).rejects.toThrow(ConflictException)

    for (const { client, mail } of [beyond, joined, worn]) {
      expect(client.invitation.update).not.toHaveBeenCalled()
      expect(mail.send).not.toHaveBeenCalled()
    }
  })

  it('resend() and revoke() answer 409 when the invitation was accepted or changed meanwhile', async () => {
    const { client, mail, service } = setup()
    client.invitation.update.mockRejectedValue(prismaError('P2025'))
    await expect(service.resend('i1', inviter)).rejects.toThrow(ConflictException)
    await expect(service.revoke('i1')).rejects.toThrow(ConflictException)
    expect(mail.send).not.toHaveBeenCalled()
  })

  it('create() and resend() hand the sender the transaction that stores the token', async () => {
    const { client, mail, service } = setup()
    await service.create({ email: 'new@example.com' }, inviter)
    await service.resend('i1', inviter)
    expect(mail.send.mock.calls.map(([, options]) => options)).toEqual([{ tx: client }, { tx: client }])
  })

  it('byToken() reveals the email only while the invitation is pending', async () => {
    const { client, service } = setup()
    expect(await service.byToken('t')).toMatchObject({ status: 'PENDING', email: 'new@example.com' })

    client.invitation.findUnique.mockResolvedValue(row({ expiresAt: new Date(Date.now() - 1) }))
    expect(await service.byToken('t')).toEqual({ status: 'EXPIRED' })
  })

  it('accept() creates the active user with the invited roles and marks the invitation accepted', async () => {
    const { client, service } = setup()
    expect(await service.accept({ token: 't', name: 'New', password: 'long-enough' })).toEqual({ email: 'new@example.com' })

    const { data } = client.user.create.mock.calls[0][0]
    expect(data).toMatchObject({ email: 'new@example.com', active: true, roles: { create: [{ roleId: 'r1' }] } })
    expect(data.password).not.toBe('long-enough')
    expect(client.invitation.updateMany.mock.calls[0][0].data).toMatchObject({ status: 'ACCEPTED', userId: 'u2' })
  })

  it('accept() answers 409 when the account was created meanwhile', async () => {
    const { client, service } = setup()
    client.user.create.mockRejectedValue(prismaError('P2002'))
    await expect(service.accept({ token: 't', name: 'New', password: 'long-enough' })).rejects.toThrow('sign in instead')
  })

  it('accept() answers 410 for an unusable token, before hashing the password', async () => {
    const { client, service } = setup()
    client.invitation.findUnique.mockResolvedValue(row({ status: 'ACCEPTED' }))
    await expect(service.accept({ token: 't', name: 'New', password: 'long-enough' })).rejects.toThrow(GoneException)
    expect(client.$transaction).not.toHaveBeenCalled()
  })
})
