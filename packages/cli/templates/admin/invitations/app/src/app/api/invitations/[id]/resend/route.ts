import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requirePermission } from '@/lib/auth'
import {
  MAIL_TRANSACTION,
  MAX_RESENDS,
  assertCanInvite,
  invitationStatus,
  newToken,
  refused,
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
      const updated = await tx.invitation.update({
        where: { id: found.id },
        data: { tokenHash, expiresAt, resendCount: { increment: 1 } },
      })
      await sendInvitation(updated, token)
      return updated
    }, MAIL_TRANSACTION)
    const [serialized] = await serializeInvitations([invitation])
    return NextResponse.json(serialized)
  } catch (error) {
    return refused(error)
  }
}
