import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requirePermission } from '@/lib/auth'
import {
  ALREADY_PENDING,
  CHANGED,
  MAIL_TRANSACTION,
  MAX_RESENDS,
  assertCanInvite,
  conflictOn,
  invitationStatus,
  newToken,
  refused,
  releaseExpired,
  sendInvitation,
  serializeInvitations,
} from '@/lib/invitations'

type Params = { params: Promise<{ id: string }> }

/** POST /api/invitations/:id/resend — a new link and a new expiry. The old link stops working only once the new one is sent. */
export async function POST(_request: NextRequest, { params }: Params) {
  const currentUser = await requirePermission('invitations.write')
  if (currentUser instanceof NextResponse) return currentUser

  const found = await prisma.invitation.findUnique({ where: { id: (await params).id } })
  if (!found) return NextResponse.json({ message: 'Invitation not found' }, { status: 404 })
  const status = invitationStatus(found)
  if (status !== 'PENDING' && status !== 'EXPIRED') {
    return NextResponse.json({ message: 'Only pending or expired invitations can be resent' }, { status: 409 })
  }
  if (found.resendCount >= MAX_RESENDS) {
    return NextResponse.json({ message: `Already resent ${MAX_RESENDS} times: revoke it and invite again` }, { status: 409 })
  }

  try {
    // Checked again: a role may have gained permissions, and the email an account
    await assertCanInvite(currentUser, found.email, found.roleIds)
    const { token, tokenHash, expiresAt } = await newToken()
    const invitation = await prisma.$transaction(async (tx) => {
      await releaseExpired(tx, found.email)
      const updated = await tx.invitation
        .update({
          // Only the row as it was read: not one accepted, revoked or resent meanwhile
          where: { id: found.id, status: 'PENDING', resendCount: found.resendCount },
          data: { tokenHash, expiresAt, pendingEmail: found.email, resendCount: { increment: 1 } },
        })
        .catch(conflictOn('P2002', ALREADY_PENDING))
        .catch(conflictOn('P2025', CHANGED))
      await sendInvitation(updated, token, tx)
      return updated
    }, MAIL_TRANSACTION)
    const [serialized] = await serializeInvitations([invitation])
    return NextResponse.json(serialized)
  } catch (error) {
    return refused(error)
  }
}
