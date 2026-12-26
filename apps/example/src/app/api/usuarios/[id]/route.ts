import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requirePermission } from '@/lib/auth'
import { MIN_PASSWORD_LENGTH } from '@/lib/password-policy'
import { hashPassword } from '@/password'
import { canGrant } from '@/rbac'

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  // Stored as the sign-in looks it up: `A@x.com` and `a@x.com` are one account
  email: z.string().trim().toLowerCase().email().optional(),
  password: z.string().min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`).optional(),
  roleIds: z.array(z.string()).optional(),
  active: z.boolean().optional(),
})

const include = { roles: { select: { role: { select: { id: true, code: true, name: true } } } } }

function serialize({
  password: _password,
  roles,
  ...rest
}: Prisma.UserGetPayload<{ include: typeof include }>) {
  return { ...rest, roles: roles.map(({ role }) => role) }
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const currentUser = await requirePermission('users.read')
  if (currentUser instanceof NextResponse) return currentUser

  const { id } = await params
  const usuario = await prisma.user.findUnique({ where: { id }, include })
  if (!usuario) {
    return NextResponse.json({ message: 'User not found' }, { status: 404 })
  }

  return NextResponse.json(serialize(usuario))
}

// Edit, (de)activate and role assignment. There is no DELETE: deactivating
// keeps the user's history and ends their sessions.
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const currentUser = await requirePermission('users.write')
  if (currentUser instanceof NextResponse) return currentUser

  const { id } = await params
  const parsed = updateSchema.safeParse(await request.json())
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? 'Invalid data' },
      { status: 400 }
    )
  }

  if (currentUser.id === id && parsed.data.active === false) {
    return NextResponse.json({ message: "You can't deactivate yourself" }, { status: 400 })
  }

  // The ceiling covers the roles the user already holds too: no password or
  // email change takes over an account with more access than yours
  const held = await prisma.userRole.findMany({ where: { userId: id }, select: { roleId: true } })
  const roleIdsInReach = [...held.map(({ roleId }) => roleId), ...(parsed.data.roleIds ?? [])]
  if (!(await canGrant(prisma, currentUser, { roleIds: roleIdsInReach }))) {
    return NextResponse.json({ message: 'You can only grant roles and permissions you hold' }, { status: 403 })
  }

  const { email } = parsed.data
  const emailTaken = async () => {
    const holder = email ? await prisma.user.findUnique({ where: { email } }) : null
    return holder !== null && holder.id !== id
  }
  const conflict = () => NextResponse.json({ message: 'This email is already in use by another user' }, { status: 409 })
  if (await emailTaken()) return conflict()

  const { password, roleIds, active, ...rest } = parsed.data
  const now = new Date()
  const usuario = await prisma.user
    .update({
      where: { id },
      data: {
        ...rest,
        // New password: every open session ends, like a deactivation
        ...(password ? { password: await hashPassword(password), sessionsRevokedAt: now } : {}),
        // New roles: the user's token goes stale and is refreshed on the next request
        ...(roleIds
          ? {
              roles: { deleteMany: {}, create: roleIds.map((roleId) => ({ roleId })) },
              accessChangedAt: now,
            }
          : {}),
        // Deactivated: every open session ends
        ...(active === undefined ? {} : { active, ...(active ? {} : { sessionsRevokedAt: now }) }),
      },
      include,
    })
    .catch(async (error: unknown) => {
      // Taken since the check above, by a request at the same time: the unique index refused this one
      if (await emailTaken()) return null
      throw error
    })
  if (!usuario) return conflict()

  return NextResponse.json(serialize(usuario))
}
